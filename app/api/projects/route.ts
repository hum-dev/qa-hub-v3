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
import { CreateProjectSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { page, limit, skip } = getPagination(req.url);
  const userId = session!.user.id;
  const role = session!.user.role;

  try {
    const where =
      role === "ADMIN" ? {} : { projectUsers: { some: { userId } } };

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: "desc" },
        include: {
          _count: { select: { modules: true, projectUsers: true } },
          modules: {
            take: 3,
            select: { id: true, name: true },
            orderBy: { createdAt: "asc" },
          },
        },
      }),
      prisma.project.count({ where }),
    ]);

    return paginated(projects, total, page, limit);
  } catch (e) {
    return serverError(e);
  }
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireSession(["ADMIN"]);
  if (error) return error;

  const { data, error: bodyError } = await parseBody(req, CreateProjectSchema);
  if (bodyError) return bodyError;

  try {
    const project = await prisma.project.create({
      data: {
        name: data.name,
        description: data.description,
        projectUsers: {
          create: { userId: session!.user.id },
        },
      },
      include: {
        _count: { select: { modules: true, projectUsers: true } },
        modules: {
          take: 3,
          select: { id: true, name: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    return created(project);
  } catch (e) {
    return serverError(e);
  }
}
