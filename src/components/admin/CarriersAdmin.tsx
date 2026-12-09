"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Pencil, Phone, Plus, Trash2, Truck, X } from "lucide-react";
import { createCarrier, deleteCarrier, updateCarrier } from "@/actions/admin";
import { carrierSchema, type CarrierFormData } from "@/lib/validations";
import { CARRIER_TYPE_LABELS, type Carrier } from "@/types";

const input = "w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-[#D99A12] focus:outline-none";

const EMPTY: CarrierFormData = {
  name: "", type: "COMPANY", phone: "", servesAbidjan: true, servesDakar: false, notes: "", isActive: true,
};

function toForm(carrier: Carrier): CarrierFormData {
  return {
    name: carrier.name,
    type: carrier.type,
    phone: carrier.phone ?? "",
    servesAbidjan: carrier.servesAbidjan,
    servesDakar: carrier.servesDakar,
    notes: carrier.notes ?? "",
    isActive: carrier.isActive,
  };
}

export function CarriersAdmin({ initialData }: { initialData: Carrier[] }) {
  const [items, setItems] = useState(initialData);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Carrier | null>(null);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<CarrierFormData>({
    resolver: zodResolver(carrierSchema),
    defaultValues: EMPTY,
  });

  function open(carrier: Carrier | null) {
    setEditing(carrier);
    reset(carrier ? toForm(carrier) : EMPTY);
    setShowForm(true);
  }

  async function onSubmit(data: CarrierFormData) {
    const result = editing ? await updateCarrier(editing.id, data) : await createCarrier(data);
    if (result.success) {
      toast.success(editing ? "Transporteur modifié" : "Transporteur ajouté");
      window.location.reload();
    } else {
      toast.error(result.error);
    }
  }

  async function handleDelete(carrier: Carrier) {
    if (!confirm(`Supprimer « ${carrier.name} » ?`)) return;
    const result = await deleteCarrier(carrier.id);
    if (result.success) {
      setItems((prev) => prev.filter((item) => item.id !== carrier.id));
      toast.success("Transporteur supprimé");
    } else {
      toast.error(result.error);
    }
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-black text-black">Transporteurs</h1>
          <p className="mt-1 text-sm text-gray-500">Entreprises et particuliers qui acheminent vos colis Paris → Abidjan / Dakar.</p>
        </div>
        <button onClick={() => open(null)} className="flex items-center gap-2 bg-[#D99A12] text-white px-5 py-2.5 rounded-xl font-semibold">
          <Plus className="w-5 h-5" />Ajouter
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="carrier-form-title">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 id="carrier-form-title" className="font-black">{editing ? "Modifier" : "Ajouter"} un transporteur</h2>
              <button onClick={() => setShowForm(false)} aria-label="Fermer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div><label htmlFor="carrier-name" className="block text-sm font-semibold mb-1">Nom *</label>
                <input id="carrier-name" {...register("name")} className={input} />
                {errors.name && <p className="text-red-500 text-xs">{errors.name.message}</p>}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><label htmlFor="carrier-type" className="block text-sm font-semibold mb-1">Type *</label>
                  <select id="carrier-type" {...register("type")} className={input}>
                    <option value="COMPANY">{CARRIER_TYPE_LABELS.COMPANY}</option>
                    <option value="PERSON">{CARRIER_TYPE_LABELS.PERSON}</option>
                  </select></div>
                <div><label htmlFor="carrier-phone" className="block text-sm font-semibold mb-1">Téléphone / WhatsApp</label>
                  <input id="carrier-phone" {...register("phone")} type="tel" className={input} /></div>
              </div>
              <fieldset>
                <legend className="block text-sm font-semibold mb-1">Destinations</legend>
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 text-sm"><input {...register("servesAbidjan")} type="checkbox" className="w-4 h-4 accent-[#D99A12]" />Abidjan</label>
                  <label className="flex items-center gap-2 text-sm"><input {...register("servesDakar")} type="checkbox" className="w-4 h-4 accent-[#D99A12]" />Dakar</label>
                </div>
              </fieldset>
              <div><label htmlFor="carrier-notes" className="block text-sm font-semibold mb-1">Notes</label>
                <textarea id="carrier-notes" {...register("notes")} rows={3} placeholder="Tarif négocié, jours de départ, contact…" className={`${input} resize-none`} /></div>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input {...register("isActive")} type="checkbox" className="w-4 h-4 accent-[#D99A12]" />Actif (proposé dans les commandes)
              </label>
              <div className="flex gap-3">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 px-4 py-2.5 border rounded-xl text-sm font-semibold">Annuler</button>
                <button type="submit" disabled={isSubmitting} className="flex-1 bg-[#D99A12] text-white px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50">
                  {isSubmitting ? "..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center shadow-sm">
          <Truck className="mx-auto h-8 w-8 text-gray-300" />
          <p className="mt-3 font-semibold text-gray-700">Aucun transporteur enregistré.</p>
          <p className="text-sm text-gray-500">Ajoutez les entreprises et personnes avec qui vous travaillez.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((carrier) => {
            const cities = [carrier.servesAbidjan && "Abidjan", carrier.servesDakar && "Dakar"].filter(Boolean).join(" · ");
            return (
              <div key={carrier.id} className="bg-white rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-black">{carrier.name}</p>
                    <p className="text-sm text-gray-500">
                      {CARRIER_TYPE_LABELS[carrier.type]}{cities && ` · ${cities}`} · {carrier._count.orders} commande{carrier._count.orders > 1 ? "s" : ""}
                    </p>
                    {carrier.phone && (
                      <a href={`tel:${carrier.phone.replace(/\s/g, "")}`} className="mt-1 inline-flex items-center gap-1 text-sm text-[#D99A12] hover:underline">
                        <Phone className="h-3.5 w-3.5" />{carrier.phone}
                      </a>
                    )}
                    {carrier.notes && <p className="mt-1 text-sm text-gray-500 whitespace-pre-line line-clamp-3">{carrier.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${carrier.isActive ? "bg-green-50 text-green-600" : "bg-gray-100 text-gray-500"}`}>
                      {carrier.isActive ? "Actif" : "Inactif"}
                    </span>
                    <button onClick={() => open(carrier)} className="p-1.5 hover:bg-gray-100 rounded-lg" title="Modifier" aria-label={`Modifier ${carrier.name}`}>
                      <Pencil className="w-4 h-4 text-gray-500" />
                    </button>
                    <button onClick={() => handleDelete(carrier)} className="p-1.5 hover:bg-red-50 rounded-lg" title="Supprimer" aria-label={`Supprimer ${carrier.name}`}>
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
