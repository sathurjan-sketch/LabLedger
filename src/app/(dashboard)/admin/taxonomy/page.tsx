import { redirect } from "next/navigation";
import {
  TaxonomyManager,
  type CategoryRow,
  type LocationRow,
} from "@/components/features/admin/TaxonomyManager";
import { requireRole } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import {
  listCategories,
  listLocations,
} from "@/server/services/taxonomy.service";

export const dynamic = "force-dynamic";

export default async function AdminTaxonomyPage() {
  try {
    await requireRole("ADMIN");
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    if (error instanceof ForbiddenError) {
      redirect("/dashboard");
    }
    throw error;
  }

  const [categories, locations] = await Promise.all([
    listCategories(),
    listLocations(),
  ]);

  const initialCategories: CategoryRow[] = categories.map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description,
  }));

  const initialLocations: LocationRow[] = locations.map((location) => ({
    id: location.id,
    name: location.name,
    building: location.building,
    room: location.room,
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Categories &amp; Laboratory Locations
        </h1>
        <p className="mt-0.5 text-xs text-slate-600">
          Configure equipment categories and laboratory storage locations used
          across the asset registry.
        </p>
      </div>

      <TaxonomyManager
        initialCategories={initialCategories}
        initialLocations={initialLocations}
      />
    </div>
  );
}
