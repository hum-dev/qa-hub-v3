import { PrismaClient, Role, Severity, IssueStatus, TestStatus } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Users
  const admin = await prisma.user.upsert({
    where: { email: 'admin@qahub.dev' },
    update: {},
    create: {
      name: 'Alex Admin',
      email: 'admin@qahub.dev',
      role: Role.ADMIN,
      b2cObjectId: 'seed-admin-001',
    },
  })

  const tester = await prisma.user.upsert({
    where: { email: 'tester@qahub.dev' },
    update: {},
    create: {
      name: 'Taylor Tester',
      email: 'tester@qahub.dev',
      role: Role.TESTER,
      b2cObjectId: 'seed-tester-001',
    },
  })

  const developer = await prisma.user.upsert({
    where: { email: 'dev@qahub.dev' },
    update: {},
    create: {
      name: 'Dana Developer',
      email: 'dev@qahub.dev',
      role: Role.DEVELOPER,
      b2cObjectId: 'seed-dev-001',
    },
  })

  // Project
  const project = await prisma.project.upsert({
    where: { id: 'seed-project-001' },
    update: {},
    create: {
      id: 'seed-project-001',
      name: 'E-Commerce Platform v2',
      description: 'Complete QA cycle for the new e-commerce platform redesign',
    },
  })

  // Assign all users to project
  for (const userId of [admin.id, tester.id, developer.id]) {
    await prisma.projectUser.upsert({
      where: { projectId_userId: { projectId: project.id, userId } },
      update: {},
      create: { projectId: project.id, userId },
    })
  }

  // Modules
  const modules = await Promise.all([
    prisma.module.upsert({
      where: { id: 'seed-module-001' },
      update: {},
      create: {
        id: 'seed-module-001',
        name: 'Authentication',
        description: 'Login, registration, password reset flows',
        projectId: project.id,
      },
    }),
    prisma.module.upsert({
      where: { id: 'seed-module-002' },
      update: {},
      create: {
        id: 'seed-module-002',
        name: 'Checkout & Payments',
        description: 'Cart, checkout flow, payment processing',
        projectId: project.id,
      },
    }),
    prisma.module.upsert({
      where: { id: 'seed-module-003' },
      update: {},
      create: {
        id: 'seed-module-003',
        name: 'Product Catalogue',
        description: 'Search, filters, product pages',
        projectId: project.id,
      },
    }),
  ])

  // Assign tester and developer to each module
  for (const mod of modules) {
    for (const userId of [tester.id, developer.id]) {
      await prisma.moduleUser.upsert({
        where: { moduleId_userId: { moduleId: mod.id, userId } },
        update: {},
        create: { moduleId: mod.id, userId },
      })
    }
  }

  // Test Cases for Auth module
  const testCases = await Promise.all([
    prisma.testCase.upsert({
      where: { id: 'seed-tc-001' },
      update: {},
      create: {
        id: 'seed-tc-001',
        title: 'User can login with valid credentials',
        description: 'Verify login form accepts valid email and password',
        steps: '1. Navigate to /login\n2. Enter valid email\n3. Enter valid password\n4. Click Sign In',
        expected: 'User is redirected to dashboard',
        moduleId: modules[0].id,
      },
    }),
    prisma.testCase.upsert({
      where: { id: 'seed-tc-002' },
      update: {},
      create: {
        id: 'seed-tc-002',
        title: 'Login fails with invalid password',
        description: 'Verify error message is shown for wrong password',
        steps: '1. Navigate to /login\n2. Enter valid email\n3. Enter wrong password\n4. Click Sign In',
        expected: 'Error message "Invalid credentials" is displayed',
        moduleId: modules[0].id,
      },
    }),
    prisma.testCase.upsert({
      where: { id: 'seed-tc-003' },
      update: {},
      create: {
        id: 'seed-tc-003',
        title: 'Password reset email is sent',
        description: 'Verify forgot password flow sends email',
        steps: '1. Click Forgot Password\n2. Enter registered email\n3. Submit form',
        expected: 'Confirmation message shown, email received within 2 minutes',
        moduleId: modules[0].id,
      },
    }),
    prisma.testCase.upsert({
      where: { id: 'seed-tc-004' },
      update: {},
      create: {
        id: 'seed-tc-004',
        title: 'Payment processes with valid card',
        description: 'Full checkout flow with valid Stripe test card',
        steps: '1. Add item to cart\n2. Proceed to checkout\n3. Enter shipping details\n4. Enter card 4242 4242 4242 4242\n5. Submit order',
        expected: 'Order confirmation page shown, email received',
        moduleId: modules[1].id,
      },
    }),
    prisma.testCase.upsert({
      where: { id: 'seed-tc-005' },
      update: {},
      create: {
        id: 'seed-tc-005',
        title: 'Declined card shows user-friendly error',
        description: 'Verify declined card produces clear error without losing cart',
        steps: '1. Add item to cart\n2. Proceed to checkout\n3. Enter card 4000 0000 0000 0002\n4. Submit order',
        expected: 'Error message shown, user stays on checkout page with cart intact',
        moduleId: modules[1].id,
      },
    }),
  ])

  // Add a test result
  await prisma.testResult.upsert({
    where: { id: 'seed-tr-001' },
    update: {},
    create: {
      id: 'seed-tr-001',
      status: TestStatus.PASS,
      comment: 'Works as expected on Chrome 124',
      testCaseId: testCases[0].id,
      runById: tester.id,
    },
  })

  await prisma.testResult.upsert({
    where: { id: 'seed-tr-002' },
    update: {},
    create: {
      id: 'seed-tr-002',
      status: TestStatus.FAIL,
      comment: 'Error message not showing on Safari',
      testCaseId: testCases[1].id,
      runById: tester.id,
    },
  })

  // Issues
  const issue = await prisma.issue.upsert({
    where: { id: 'seed-issue-001' },
    update: {},
    create: {
      id: 'seed-issue-001',
      title: 'Login error message missing on Safari 17',
      description: 'The invalid credentials error message does not appear on Safari 17.x. The form silently resets instead.',
      severity: Severity.HIGH,
      status: IssueStatus.OPEN,
      moduleId: modules[0].id,
      testCaseId: testCases[1].id,
      assigneeId: developer.id,
      creatorId: tester.id,
    },
  })

  await prisma.issue.upsert({
    where: { id: 'seed-issue-002' },
    update: {},
    create: {
      id: 'seed-issue-002',
      title: 'Payment form loses state on browser back',
      description: 'When user clicks browser back from review page and returns to payment, all card fields are cleared.',
      severity: Severity.CRITICAL,
      status: IssueStatus.IN_PROGRESS,
      moduleId: modules[1].id,
      assigneeId: developer.id,
      creatorId: tester.id,
    },
  })

  await prisma.issue.upsert({
    where: { id: 'seed-issue-003' },
    update: {},
    create: {
      id: 'seed-issue-003',
      title: 'Password reset link expires too quickly',
      description: 'Reset link expires after 5 minutes, should be 30 minutes per spec.',
      severity: Severity.MEDIUM,
      status: IssueStatus.OPEN,
      moduleId: modules[0].id,
      creatorId: tester.id,
    },
  })

  // Comment with mention
  await prisma.comment.upsert({
    where: { id: 'seed-comment-001' },
    update: {},
    create: {
      id: 'seed-comment-001',
      body: '@Dana Developer - can you check the Safari UA detection in the auth middleware?',
      issueId: issue.id,
      authorId: tester.id,
    },
  })

  // Notification
  await prisma.notification.upsert({
    where: { id: 'seed-notif-001' },
    update: {},
    create: {
      id: 'seed-notif-001',
      message: 'Taylor Tester mentioned you in: Login error message missing on Safari 17',
      type: 'mention',
      link: '/issues/seed-issue-001',
      userId: developer.id,
    },
  })

  console.log('✅ Seed complete')
  console.log('   Users:     admin@qahub.dev | tester@qahub.dev | dev@qahub.dev')
  console.log('   Project:   E-Commerce Platform v2')
  console.log('   Modules:   Authentication, Checkout & Payments, Product Catalogue')
  console.log('   TestCases: 5 | Issues: 3 | Results: 2')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
