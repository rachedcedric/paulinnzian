// Role checks shared by the admin server actions. Not a "use server" module: these must never be callable from the browser.
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hasAdminRole, MANAGER_ROLES, SUPER_ADMIN_ROLES, VIEWER_ROLES, type AdminRole } from "@/lib/admin-permissions";

async function requireRole(allowedRoles: readonly AdminRole[]) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Non autorisé");

  const user = await prisma.adminUser.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });
  if (!user || !hasAdminRole(user.role, allowedRoles)) throw new Error("Accès interdit");
  return session;
}

export const requireViewer = () => requireRole(VIEWER_ROLES);
export const requireManager = () => requireRole(MANAGER_ROLES);
export const requireSuperAdmin = () => requireRole(SUPER_ADMIN_ROLES);
