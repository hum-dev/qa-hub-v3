import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  requireSession,
  parseBody,
  getPagination,
  paginated,
  created,
  serverError,
} from "@/lib/api";
import { CreateIssueSchema } from "@/lib/validators";
import { emitToProject, emitActivity, emitToUser } from "@/lib/socket";

type Ctx = { params: { id: string } };

export async function GET(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession();
  if (error) return error;

  const { page, limit, skip } = getPagination(req.url);
  const { searchParams } = new URL(req.url);
  const severity = searchParams.get("severity");
  const status = searchParams.get("status");
  const assigneeId = searchParams.get("assigneeId");

  try {
    const where = {
      moduleId: params.id,
      ...(severity ? { severity: severity as never } : {}),
      ...(status ? { status: status as never } : {}),
      ...(assigneeId ? { assigneeId } : {}),
    };

    const [issues, total] = await Promise.all([
      prisma.issue.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ severity: "asc" }, { createdAt: "desc" }],
        include: {
          module: { select: { id: true, name: true, projectId: true } },
          assignee: { select: { id: true, name: true, image: true } },
          creator: { select: { id: true, name: true } },
          testCase: { select: { id: true, title: true } },
          _count: { select: { comments: true } },
        },
      }),
      prisma.issue.count({ where }),
    ]);

    return paginated(issues, total, page, limit);
  } catch (e) {
    return serverError(e);
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { data, error: bodyError } = await parseBody(req, CreateIssueSchema);
  if (bodyError) return bodyError;

  try {
    const module = await prisma.module.findUnique({
      where: { id: params.id },
      select: { projectId: true },
    });

    const issue = await prisma.issue.create({
      data: {
        ...data,
        moduleId: params.id,
        creatorId: session!.user.id,
      },
      include: {
        module: { select: { id: true, name: true, projectId: true } },
        assignee: { select: { id: true, name: true } },
        creator: { select: { id: true, name: true } },
        testCase: { select: { id: true, title: true } },
        _count: { select: { comments: true } },
      },
    });

    // Emit real-time events
    if (module?.projectId) {
      emitToProject(module.projectId, "issue:created", issue);
      emitActivity(
        module.projectId,
        `New issue logged: ${issue.title}`,
        session!.user.name ?? "Unknown",
      );

      // Notify assignee
      if (issue.assigneeId) {
        await prisma.notification.create({
          data: {
            message: `${session!.user.name} assigned you issue: ${issue.title}`,
            type: "assignment",
            link: `/issues/${issue.id}`,
            userId: issue.assigneeId,
          },
        });
        emitToUser(issue.assigneeId, "notification:new", {
          message: `${session!.user.name} assigned you issue: ${issue.title}`,
          link: `/issues/${issue.id}`,
        });
      }
    }

    return created(issue);
  } catch (e) {
    return serverError(e);
  }
}
