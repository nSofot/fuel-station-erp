
import "dotenv/config";

import { PrismaClient, Prisma } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// --------------------------------------------------
// Prisma Client Configuration
// --------------------------------------------------

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured in the .env file.");
}

const adapter = new PrismaPg({
  connectionString,
});

const prisma = new PrismaClient({ adapter });

// --------------------------------------------------
// Roles
// --------------------------------------------------

const roleData: Prisma.UserRoleCreateInput[] = [
  {
    name: "SUPER ADMIN",
    description:
      "Full system access including user and system administration.",
  },
  {
    name: "ADMIN",
    description: "Full operational and administrative access.",
  },
  {
    name: "MANAGER",
    description: "Manages daily fuel station operations.",
  },
  {
    name: "SUPERVISOR",
    description: "Supervises daily operations and employees.",
  },
  {
    name: "ACCOUNTANT",
    description: "Manages financial records, payments and reports.",
  },
  {
    name: "CASHIER",
    description: "Handles daily cash collections and transactions.",
  },
  {
    name: "PUMPMAN",
    description: "Handles fuel dispensing and meter readings.",
  },
  {
    name: "STORE KEEPER",
    description: "Manages fuel stock and inventory records.",
  },
  {
    name: "EMPLOYEE",
    description: "General employee access.",
  },
];

// --------------------------------------------------
// Privileges
// --------------------------------------------------

const privilegeData: Prisma.UserPrivilegeCreateInput[] = [
  // Super Admin
  {
    name: "superadmin:access",
    module: "Super Admin",
    description:
      "Provides unrestricted access to all system modules, administrative functions, configurations, and user privileges.",
  },

  // Users
  {
    name: "users:view",
    module: "Users",
    description:
      "View the list of system users and their account details.",
  },
  {
    name: "users:add",
    module: "Users",
    description:
      "Create new system user accounts and assign initial roles and privileges.",
  },
  {
    name: "users:edit",
    module: "Users",
    description:
      "Update existing user information, account details, roles, and privileges.",
  },
  {
    name: "users:delete",
    module: "Users",
    description:
      "Delete or deactivate existing system user accounts.",
  },

  // Employees
  {
    name: "employees:view",
    module: "Employees",
    description:
      "View employee records, personal information, employment details, and job assignments.",
  },
  {
    name: "employees:add",
    module: "Employees",
    description:
      "Register new employees and create their employment records.",
  },
  {
    name: "employees:edit",
    module: "Employees",
    description:
      "Update employee personal information, contact details, employment status, and job assignments.",
  },
  {
    name: "employees:delete",
    module: "Employees",
    description:
      "Delete or deactivate employee records.",
  },

  // Fuel Management
  {
    name: "fuel:view",
    module: "Fuel",
    description:
      "View fuel types, available stock quantities, fuel prices, and fuel inventory information.",
  },
  {
    name: "fuel:manage",
    module: "Fuel",
    description:
      "Manage fuel inventory, update stock records, and maintain fuel-related information.",
  },
  {
    name: "fuel:price:update",
    module: "Fuel",
    description:
      "Update selling prices and other configured prices for different fuel types.",
  },

  // Suppliers
  {
    name: "suppliers:view",
    module: "Suppliers",
    description:
      "View the list of suppliers and their contact information.",
  },
  {
    name: "suppliers:add",
    module: "Suppliers",
    description:
      "Create new supplier records and register supplier information.",
  },
  {
    name: "suppliers:edit",
    module: "Suppliers",
    description:
      "Update existing supplier information and contact details.",
  },
  {
    name: "suppliers:delete",
    module: "Suppliers",
    description:
      "Delete or deactivate supplier records.",
  },
  
  // Purchases
  {
    name: "purchases:view",
    module: "Purchases",
    description:
      "View fuel purchase records, supplier information, purchase invoices, and transaction history.",
  },
  {
    name: "purchases:add",
    module: "Purchases",
    description:
      "Create new purchase records and register fuel or other inventory purchases.",
  },
  {
    name: "purchases:edit",
    module: "Purchases",
    description:
      "Modify existing purchase records, quantities, prices, supplier details, and invoice information.",
  },
  {
    name: "purchases:approve",
    module: "Purchases",
    description:
      "Review and approve pending purchase transactions before they are finalized.",
  },

  // Sales
  {
    name: "sales:view",
    module: "Sales",
    description:
      "View fuel sales records, sales transactions, revenue details, and sales history.",
  },
  {
    name: "sales:add",
    module: "Sales",
    description:
      "Record new fuel sales transactions and register sales details.",
  },
  {
    name: "sales:edit",
    module: "Sales",
    description:
      "Modify permitted sales transaction details and correct recorded sales information.",
  },
  {
    name: "sales:delete",
    module: "Sales",
    description:
      "Delete or void sales records according to the system's authorization and audit policies.",
  },

  // Expenses
  {
    name: "expenses:view",
    module: "Expenses",
    description:
      "View expense records, expense categories, payment details, and expense history.",
  },
  {
    name: "expenses:add",
    module: "Expenses",
    description:
      "Create new expense records and register business operating expenses.",
  },
  {
    name: "expenses:edit",
    module: "Expenses",
    description:
      "Update existing expense records, amounts, categories, descriptions, and payment information.",
  },
  {
    name: "expenses:approve",
    module: "Expenses",
    description:
      "Review and approve pending expense claims and business expense transactions.",
  },

  // Reports
  {
    name: "reports:view",
    module: "Reports",
    description:
      "Access and view system reports, including fuel stock, purchases, sales, expenses, and financial summaries.",
  },
  {
    name: "reports:export",
    module: "Reports",
    description:
      "Export authorized system reports and business data into supported file formats.",
  },

  // Settings
  {
    name: "settings:view",
    module: "Settings",
    description:
      "View system configuration, business information, and application settings.",
  },
  {
    name: "settings:manage",
    module: "Settings",
    description:
      "Create, modify, and manage system configurations, business settings, and application preferences.",
  },
];

// --------------------------------------------------
// Administrator User
// --------------------------------------------------

const userData = [
  {
    email: "admin@autocare.lk",
    name: "Administrator",
    username: "Admin",
    passwordHash:
      "$2a$12$E0aQQTA8fhVAPFsT.YA/2ugghOF99nTx362fR.oCCiqj8jhLzi/zq",
  },
];

// --------------------------------------------------
// Seed Roles
// --------------------------------------------------

async function seedRoles() {
  console.log("Seeding roles...");

  for (const role of roleData) {
    await prisma.userRole.upsert({
      where: {
        name: role.name,
      },
      update: {
        description: role.description,
      },
      create: role,
    });
  }

  console.log(
    `Successfully seeded ${roleData.length} roles.`
  );
}

// --------------------------------------------------
// Seed Privileges
// --------------------------------------------------

async function seedPrivileges() {
  console.log("Seeding privileges...");

  for (const privilege of privilegeData) {
    await prisma.userPrivilege.upsert({
      where: {
        name: privilege.name,
      },
      update: {
        module: privilege.module,
        description: privilege.description,
      },
      create: privilege,
    });
  }

  console.log(
    `Successfully seeded ${privilegeData.length} privileges.`
  );
}

// --------------------------------------------------
// Assign Privileges to Roles
// --------------------------------------------------

async function seedRolePrivileges() {
  console.log("Assigning privileges to roles...");

  // 1. Find SUPER ADMIN role
  const superAdminRole = await prisma.userRole.findUnique({
    where: {
      name: "SUPER ADMIN",
    },
  });

  if (!superAdminRole) {
    throw new Error("SUPER ADMIN role not found.");
  }

  // 2. Retrieve all registered privileges
  const allPrivileges = await prisma.userPrivilege.findMany({
    select: {
      id: true,
      name: true,
    },
  });

  // 3. Assign all privileges to SUPER ADMIN
  await prisma.userRole.update({
    where: {
      id: superAdminRole.id,
    },
    data: {
      privileges: {
        set: allPrivileges.map((privilege) => ({
          id: privilege.id,
        })),
      },
    },
  });

  console.log(
    `Successfully assigned ${allPrivileges.length} privileges to SUPER ADMIN.`
  );
}

// --------------------------------------------------
// Seed Administrator User
// --------------------------------------------------

async function seedUsers() {
  console.log("Seeding users...");

  for (const user of userData) {
    // 1. Create or update administrator
    const admin = await prisma.user.upsert({
      where: {
        email: user.email,
      },
      update: {
        name: user.name,
        username: user.username,
        passwordHash: user.passwordHash,
      },
      create: {
        email: user.email,
        name: user.name,
        username: user.username,
        passwordHash: user.passwordHash,
      },
    });

    // 2. Assign SUPER ADMIN role and direct privilege
    const updatedAdmin = await prisma.user.update({
      where: {
        id: admin.id,
      },
      data: {
        roles: {
          set: [
            {
              name: "SUPER ADMIN",
            },
          ],
        },
        privileges: {
          set: [
            {
              name: "superadmin:access",
            },
          ],
        },
      },
      include: {
        roles: {
          include: {
            privileges: true,
          },
        },
        privileges: true,
      },
    });

    console.log("Administrator created/updated:");

    console.log({
      id: updatedAdmin.id,
      name: updatedAdmin.name,
      username: updatedAdmin.username,
      email: updatedAdmin.email,

      roles: updatedAdmin.roles.map(
        (role) => role.name
      ),

      directPrivileges: updatedAdmin.privileges.map(
        (privilege) => privilege.name
      ),

      rolePrivileges: updatedAdmin.roles.flatMap(
        (role) =>
          role.privileges.map(
            (privilege) => privilege.name
          )
      ),
    });
  }
}

// --------------------------------------------------
// Main Seed Function
// --------------------------------------------------

async function main() {
  console.log("-----------------------------------");
  console.log("Starting Fuel Station ERP Seeding");
  console.log("-----------------------------------");

  // 1. Create or update roles
  await seedRoles();

  // 2. Create or update privileges
  await seedPrivileges();

  // 3. Assign all privileges to SUPER ADMIN
  await seedRolePrivileges();

  // 4. Create or update administrator
  await seedUsers();

  console.log("-----------------------------------");
  console.log("Database seeding completed!");
  console.log("-----------------------------------");
}

// --------------------------------------------------
// Execute Seed
// --------------------------------------------------

main()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
