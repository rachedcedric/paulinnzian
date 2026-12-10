"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ListChecks, Save, Send, Settings2 } from "lucide-react";
import {
  sendMarketingTest,
  setMarketingSecret,
  updateMarketingSettings,
  type adminGetMarketing,
} from "@/actions/marketing";
import { AD_PLATFORMS, CONVERSION_ACTIONS, parseMatrix, type AdPlatform, type ConversionAction, type ConversionMatrix } from "@/lib/marketing";
import { formatOrderDateTime } from "@/lib/order-list";
import { marketingSettingsSchema } from "@/lib/validations";

type MarketingData = Awaited<ReturnType<typeof adminGetMarketing>>;
type SecretKey = keyof MarketingData["secrets"];
type ServerPlatform = "meta" | "tiktok";

const INPUT = "w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#D99A12] focus:outline-none";
const PRIMARY_BUTTON =
  "flex items-center gap-2 bg-[#D99A12] hover:bg-[#C8912D] disabled:opacity-50 text-white font-bold px-6 py-3 rounded-xl transition-all";
const SECONDARY_BUTTON =
  "px-3 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-black hover:bg-gray-50 disabled:opacity-50";

const PLATFORM_LABELS: Record<string, string> = { meta: "Meta", tiktok: "TikTok", google: "Google" };
const ACTION_LABELS: Record<string, string> = {
  whatsapp: "Clic WhatsApp",
  devis: "Devis envoyé",
  contact: "Formulaire de contact",
  purchase: "Commande",
  test: "Essai",
};
const ORIGIN_LABELS: Record<string, string> = { visitor: "Visiteur", admin: "Commande (admin)", test: "Essai" };
const STATUS_LABELS: Record<string, string> = { sent: "Envoyé", rejected: "Refusé", error: "Erreur" };
const STATUS_STYLES: Record<string, string> = {
  sent: "bg-green-50 text-green-700",
  rejected: "bg-red-50 text-red-700",
  error: "bg-amber-50 text-amber-700",
};
const GOOGLE_LABEL_NAMES: Record<ConversionAction, string> = {
  whatsapp: "Étiquette « Clic WhatsApp »",
  devis: "Étiquette « Devis »",
  contact: "Étiquette « Formulaire de contact »",
};

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-2xl shadow-sm p-6">
      <h2 className="font-black text-black">{title}</h2>
      {description && <p className="text-xs text-gray-500 mt-1">{description}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

function TextField(props: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  help?: string;
  placeholder?: string;
  error?: string;
}) {
  const { id, label, value, onChange, help, placeholder, error } = props;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-black mb-1">{label}</label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={help || error ? `${id}-hint` : undefined}
        className={`${INPUT} ${error ? "border-red-400" : ""}`}
      />
      <p id={`${id}-hint`} className="text-xs mt-1">
        {error && <span className="block text-red-600">{error}</span>}
        {help && <span className="block text-gray-500">{help}</span>}
      </p>
    </div>
  );
}

function Toggle({ id, label, checked, onChange, help }: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void; help?: string }) {
  return (
    <div>
      <label htmlFor={id} className="flex items-center gap-3 text-sm font-semibold text-black cursor-pointer">
        <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="w-4 h-4 accent-[#D99A12]" />
        {label}
      </label>
      {help && <p className="text-xs text-gray-500 mt-1 ml-7">{help}</p>}
    </div>
  );
}

/** Write-only: the stored token never comes back, only its last 4 characters. */
function SecretField({ id, label, help, stored, onSave }: { id: string; label: string; help: string; stored: string | null; onSave: (value: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(value: string) {
    setBusy(true);
    if (await onSave(value)) setDraft("");
    setBusy(false);
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-black mb-1">{label}</label>
      <p className="text-xs text-gray-600 mb-2">Jeton enregistré : {stored ?? "aucun"}</p>
      <div className="flex flex-wrap gap-2">
        <input
          id={id}
          type="password"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={stored ? "Coller un nouveau jeton" : "Coller le jeton"}
          autoComplete="new-password"
          aria-describedby={`${id}-help`}
          className={`${INPUT} flex-1 min-w-0`}
        />
        <button type="button" disabled={busy || !draft.trim()} onClick={() => save(draft)} className={SECONDARY_BUTTON}>
          {stored ? "Remplacer" : "Enregistrer"}
        </button>
        {stored && (
          <button type="button" disabled={busy} onClick={() => save("")} className={SECONDARY_BUTTON}>
            Effacer
          </button>
        )}
      </div>
      <p id={`${id}-help`} className="text-xs text-gray-500 mt-1">{help}</p>
    </div>
  );
}

function TestButton({ platform }: { platform: ServerPlatform }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  async function run() {
    setBusy(true);
    setResult(await sendMarketingTest(platform));
    setBusy(false);
    router.refresh();
  }

  return (
    <div>
      <button type="button" onClick={run} disabled={busy} className={`${SECONDARY_BUTTON} flex items-center gap-2`}>
        <Send className="w-4 h-4" />
        {busy ? "Envoi..." : "Envoyer un événement test"}
      </button>
      <p className="text-xs text-gray-500 mt-1">L&apos;essai utilise les réglages enregistrés.</p>
      {result && (
        <p role="status" className={`text-sm mt-2 ${result.success ? "text-green-700" : "text-red-700"}`}>
          {result.message}
        </p>
      )}
    </div>
  );
}

export function MarketingAdmin({ data }: { data: MarketingData }) {
  const router = useRouter();
  const [tab, setTab] = useState<"settings" | "log">("settings");
  const [settings, setSettings] = useState<Record<string, string>>(data.settings);
  const [matrix, setMatrix] = useState<ConversionMatrix>(() => parseMatrix(data.settings.marketing_matrix));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const value = (key: string) => settings[key] ?? "";
  const setValue = (key: string, next: string) => setSettings((previous) => ({ ...previous, [key]: next }));
  // Platforms are on unless switched off; sending orders stays off until switched on.
  const isOn = (key: string) => settings[key] !== "false";

  function toggleCell(action: ConversionAction, platform: AdPlatform, checked: boolean) {
    setMatrix((previous) => ({ ...previous, [action]: { ...previous[action], [platform]: checked } }));
  }

  async function handleSave() {
    const payload = { ...settings, marketing_matrix: JSON.stringify(matrix) };
    const parsed = marketingSettingsSchema.safeParse(payload);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = "Format non reconnu : vérifiez la valeur copiée.";
      setErrors(fieldErrors);
      toast.error("Certains champs sont invalides.");
      return;
    }
    setErrors({});
    setSaving(true);
    const result = await updateMarketingSettings(parsed.data);
    setSaving(false);
    if (result.success) {
      toast.success("Réglages enregistrés");
      router.refresh();
    } else {
      toast.error(result.error ?? "Erreur");
    }
  }

  async function saveSecret(key: SecretKey, token: string) {
    const result = await setMarketingSecret(key, token);
    if (!result.success) {
      toast.error(result.error ?? "Erreur");
      return false;
    }
    toast.success(token ? "Jeton enregistré" : "Jeton effacé");
    router.refresh();
    return true;
  }

  const field = (key: string, label: string, help: string, placeholder?: string) => (
    <TextField id={key} label={label} help={help} placeholder={placeholder} value={value(key)} error={errors[key]} onChange={(next) => setValue(key, next)} />
  );

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-black">Marketing</h1>
        <p className="text-gray-500 text-sm">Pixels, conversions et suivi des envois vers Meta, TikTok et Google.</p>
      </div>

      <div role="tablist" aria-label="Sections marketing" className="flex gap-2 mb-6">
        {([
          ["settings", "Réglages", Settings2],
          ["log", "Journal", ListChecks],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold ${tab === id ? "bg-black text-white" : "bg-white text-black hover:bg-gray-50"}`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "settings" ? (
        <div className="max-w-2xl space-y-6">
          <Card title="Meta (Facebook, Instagram)">
            <Toggle id="marketing_meta_enabled" label="Activé" checked={isOn("marketing_meta_enabled")} onChange={(on) => setValue("marketing_meta_enabled", on ? "true" : "false")} />
            {field("facebook_pixel_id", "ID du pixel", "Gestionnaire d'événements → votre ensemble de données → Paramètres : ID", "123456789012345")}
            <SecretField
              id="meta_capi_token"
              label="Jeton API Conversions"
              help="Même page → API Conversions → Générer un jeton d'accès"
              stored={data.secrets.meta_capi_token}
              onSave={(token) => saveSecret("meta_capi_token", token)}
            />
            {field("meta_test_event_code", "Code de test", "Gestionnaire d'événements → Tester les événements (TEST…)", "TEST12345")}
            <TestButton platform="meta" />
          </Card>

          <Card title="TikTok">
            <Toggle id="marketing_tiktok_enabled" label="Activé" checked={isOn("marketing_tiktok_enabled")} onChange={(on) => setValue("marketing_tiktok_enabled", on ? "true" : "false")} />
            {field("tiktok_pixel_id", "ID du pixel", "TikTok Ads Manager → Outils → Événements → votre pixel : ID (C…)", "CXXXXXXXXXXXXXXXXX")}
            <SecretField
              id="tiktok_events_token"
              label="Jeton Events API"
              help="Même pixel → Paramètres → Events API → Générer un jeton"
              stored={data.secrets.tiktok_events_token}
              onSave={(token) => saveSecret("tiktok_events_token", token)}
            />
            {field("tiktok_test_event_code", "Code de test", "TikTok Ads Manager → Événements → votre pixel → Tester les événements (TEST…)", "TEST12345")}
            <TestButton platform="tiktok" />
          </Card>

          <Card title="Google (Ads et Analytics)">
            <Toggle id="marketing_google_enabled" label="Activé" checked={isOn("marketing_google_enabled")} onChange={(on) => setValue("marketing_google_enabled", on ? "true" : "false")} />
            {field("google_ads_id", "ID Google Ads", "Objectifs → Conversions → action → Configurer la balise : AW-…", "AW-123456789")}
            {field("google_analytics_id", "ID Google Analytics", "Administration → Flux de données → ID de mesure G-…", "G-XXXXXXXXXX")}
            {CONVERSION_ACTIONS.map((action) =>
              field(`google_ads_label_${action}`, GOOGLE_LABEL_NAMES[action], "La partie après la barre oblique dans AW-123456789/AbCdEf"),
            )}
          </Card>

          <Card title="Actions suivies" description="Cochez les plateformes qui reçoivent chaque action du site.">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500">
                    <th scope="col" className="py-2 pr-4 font-semibold">Action</th>
                    {AD_PLATFORMS.map((platform) => (
                      <th key={platform} scope="col" className="py-2 px-3 font-semibold text-center">{PLATFORM_LABELS[platform]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CONVERSION_ACTIONS.map((action) => (
                    <tr key={action} className="border-t border-gray-100">
                      <th scope="row" className="py-2 pr-4 text-left font-semibold text-black">{ACTION_LABELS[action]}</th>
                      {AD_PLATFORMS.map((platform) => (
                        <td key={platform} className="py-2 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={matrix[action][platform]}
                            onChange={(event) => toggleCell(action, platform, event.target.checked)}
                            aria-label={`${ACTION_LABELS[action]} vers ${PLATFORM_LABELS[platform]}`}
                            className="w-4 h-4 accent-[#D99A12]"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Commandes">
            <Toggle
              id="marketing_purchase_enabled"
              label="Envoyer les commandes à Meta et TikTok"
              checked={value("marketing_purchase_enabled") === "true"}
              onChange={(on) => setValue("marketing_purchase_enabled", on ? "true" : "false")}
              help="À activer après avoir validé le texte de la page Confidentialité."
            />
          </Card>

          <button type="button" onClick={handleSave} disabled={saving} className={PRIMARY_BUTTON}>
            <Save className="w-5 h-5" />
            {saving ? "Enregistrement..." : "Enregistrer"}
          </button>
        </div>
      ) : (
        <MarketingLog data={data} />
      )}
    </div>
  );
}

function MarketingLog({ data }: { data: MarketingData }) {
  const [platform, setPlatform] = useState("all");
  const [status, setStatus] = useState("all");
  const rows = useMemo(
    () => data.log.filter((row) => (platform === "all" || row.platform === platform) && (status === "all" || row.status === status)),
    [data.log, platform, status],
  );
  const count = (target: string, wanted: string) =>
    data.summary.find((entry) => entry.platform === target && entry.status === wanted)?.count ?? 0;
  const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-2xl shadow-sm p-6">
        <h2 className="font-black text-black mb-3">7 derniers jours</h2>
        <ul className="space-y-1 text-sm text-black">
          {(["meta", "tiktok"] as const).map((target) => (
            <li key={target}>
              <span className="font-semibold">{PLATFORM_LABELS[target]} :</span>{" "}
              {plural(count(target, "sent"), "envoyé")}, {plural(count(target, "rejected"), "refusé")}, {plural(count(target, "error"), "erreur")}
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-white rounded-2xl shadow-sm p-6">
        <div className="flex flex-wrap items-end gap-4 mb-4">
          <h2 className="font-black text-black mr-auto">100 derniers envois</h2>
          <label className="text-sm font-semibold text-black">
            Plateforme{" "}
            <select value={platform} onChange={(event) => setPlatform(event.target.value)} className="ml-1 px-2 py-1 border border-gray-200 rounded-lg text-sm">
              <option value="all">Toutes</option>
              <option value="meta">Meta</option>
              <option value="tiktok">TikTok</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-black">
            Statut{" "}
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="ml-1 px-2 py-1 border border-gray-200 rounded-lg text-sm">
              <option value="all">Tous</option>
              <option value="sent">Envoyé</option>
              <option value="rejected">Refusé</option>
              <option value="error">Erreur</option>
            </select>
          </label>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-gray-500">Aucun envoi pour ces filtres.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500">
                  {["Date", "Plateforme", "Action", "Origine", "Statut", "Détail"].map((heading) => (
                    <th key={heading} scope="col" className="py-2 pr-4 font-semibold whitespace-nowrap">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const when = formatOrderDateTime(row.createdAt);
                  const detail = [row.httpStatus ? `HTTP ${row.httpStatus}` : null, row.error, row.orderRef ? `Commande ${row.orderRef}` : null]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <tr key={row.id} className="border-t border-gray-100 align-top">
                      <td className="py-2 pr-4 whitespace-nowrap">{when.date} {when.time}</td>
                      <td className="py-2 pr-4">{PLATFORM_LABELS[row.platform] ?? row.platform}</td>
                      <td className="py-2 pr-4">{ACTION_LABELS[row.action] ?? row.action}</td>
                      <td className="py-2 pr-4">{ORIGIN_LABELS[row.origin] ?? row.origin}</td>
                      <td className="py-2 pr-4">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_STYLES[row.status] ?? ""}`}>
                          {STATUS_LABELS[row.status] ?? row.status}
                        </span>
                      </td>
                      <td className="py-2 text-gray-600 break-words">{detail || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
