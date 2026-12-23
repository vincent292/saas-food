"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useActionState, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Clock,
  Copy,
  KeyRound,
  Mail,
  MapPin,
  PartyPopper,
  Sparkles,
  Store,
  UserCheck,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { createOwnedRestaurantFormAction, type CreateRestaurantFormState } from "@/app/admin/actions";
import { GoogleLocationFields } from "@/components/location/GoogleLocationFields";
import { CompressedImageInput } from "@/components/settings/CompressedImageInput";
import { BrandLoadingOverlay } from "@/components/ui/BrandLoadingOverlay";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import {
  categoriesForBusinessType,
  defaultRestaurantCategory,
  restaurantBusinessTypeOptions,
  restaurantLocationOptions,
} from "@/lib/restaurant-directory-options";
import type { BusinessType } from "@/types/restaurant.types";

const errorMessages: Record<string, string> = {
  invalid: "Revisa los datos obligatorios.",
  "owner-only": "Este formulario es para duenos de negocio, no para superadmin.",
  "restaurant-exists": "Ya tienes una sucursal no archivada. Para otra sucursal usa el flujo de sucursales.",
  "service-role-required": "Falta SUPABASE_SERVICE_ROLE_KEY para crear el restaurante desde este flujo.",
  "slug-exists": "Ese slug publico ya esta en uso. Prueba con otro.",
  "storage-upload": "No se pudieron subir las imagenes. Intenta con archivos mas livianos.",
  "branch-user-email-exists": "Ese correo ya existe. Usa otro correo para el responsable de esta sucursal.",
  "branch-user-create": "No se pudo crear el usuario responsable de la sucursal.",
  "branch-user-profile": "Se creo el usuario, pero no se pudo guardar su perfil. Intenta nuevamente.",
  create: "No se pudo crear el restaurante. Intenta nuevamente.",
};

const initialState: CreateRestaurantFormState = {};

type StepNumber = 1 | 2 | 3;

const STEP_META: Record<
  StepNumber,
  {
    badge: string;
    heading: string;
    story: string;
    image: string;
    imageAlt: string;
    shortTitle: string;
    shortSubtitle: string;
  }
> = {
  1: {
    badge: "Paso 1 de 3 · Identidad",
    heading: "Dale vida a tu negocio",
    story: "Elige el nombre, categoría e imagen de tu restaurante. Así es como tus clientes lo descubrirán en yopido.shop.",
    image: "/images/onboarding/step-1-storefront.webp",
    imageAlt: "Ilustración 3D de un restaurante moderno iluminándose",
    shortTitle: "Tu marca",
    shortSubtitle: "Nombre, rubro y logo",
  },
  2: {
    badge: "Paso 2 de 3 · Ubicación",
    heading: "Pon tu local en el mapa",
    story: "Marca la ubicación exacta de tu sucursal para mostrarla a clientes cercanos y coordinar entregas o retiros sin errores.",
    image: "/images/onboarding/step-2-location.webp",
    imageAlt: "Ilustración 3D de un mapa con pin luminoso sobre tu restaurante",
    shortTitle: "Ubicación",
    shortSubtitle: "Dirección y mapa",
  },
  3: {
    badge: "Paso 3 de 3 · ¡Último paso!",
    heading: "¡Estás a un paso de completar y unirte a nosotros!",
    story: "Solo falta definir al responsable que operará esta sucursal. Al confirmar, tu restaurante quedará listo para abrir puertas.",
    image: "/images/onboarding/step-3-almost-there.webp",
    imageAlt: "Ilustración 3D de un dueño de restaurante abriendo las puertas con llave luminosa",
    shortTitle: "Apertura",
    shortSubtitle: "Responsable y lanzamiento",
  },
};

function readableCreateError(error?: string) {
  if (!error) return "";
  if (error.startsWith("create:")) {
    return `No se pudo crear el restaurante. Detalle tecnico: ${error.replace("create:", "")}`;
  }
  if (error.startsWith("setup:")) {
    return `El restaurante se creo, pero fallo la configuracion inicial. Detalle tecnico: ${error.replace("setup:", "")}`;
  }
  return errorMessages[error] ?? errorMessages.create;
}

function slugifyPreview(input: string) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function stepForServerError(error?: string): StepNumber | null {
  if (!error) return null;
  if (error.startsWith("branch-user")) return 3;
  if (error === "slug-exists" || error === "storage-upload") return 1;
  return null;
}

export function OwnerRestaurantCreateFormClient({
  description = "Completa los datos públicos de tu negocio en 3 pasos rápidos. Luego entrarás al panel para cargar tu menú, horarios y caja.",
  submitLabel = "Crear mi restaurante y abrir puertas",
  successTitle = "¡Felicidades! Tu restaurante ya es parte de yopido.shop",
  title = "Datos de tu restaurante",
}: {
  description?: string;
  submitLabel?: string;
  successTitle?: string;
  title?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<StepNumber>(1);
  const [copied, setCopied] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (prevState: CreateRestaurantFormState, formData: FormData) => {
      const nextState = await createOwnedRestaurantFormAction(prevState, formData);
      const errorStep = stepForServerError(nextState.error);
      if (errorStep) {
        setStep(errorStep);
      }
      return nextState;
    },
    initialState,
  );
  const values = state.values ?? {};
  const [step2Mounted, setStep2Mounted] = useState(Boolean(values.latitude || values.longitude));
  const [localError, setLocalError] = useState("");

  // Live preview state for the storytelling panel
  const [previewName, setPreviewName] = useState(values.name ?? "");
  const [previewSlug, setPreviewSlug] = useState(values.slug ?? "");
  const [previewCity, setPreviewCity] = useState(values.city || "Cochabamba");
  const [selectedBusinessType, setSelectedBusinessType] = useState<BusinessType>((values.businessType || "food") as BusinessType);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState("");

  const nameInputRef = useRef<HTMLInputElement>(null);
  const branchNameRef = useRef<HTMLInputElement>(null);
  const branchEmailRef = useRef<HTMLInputElement>(null);

  const publicCategory = values.publicCategory || defaultRestaurantCategory(selectedBusinessType);
  const redirectTo = state.redirectTo ?? "/dueno";

  const displaySlug = useMemo(() => {
    const raw = previewSlug.trim() || slugifyPreview(previewName);
    return raw || "tu-restaurante";
  }, [previewName, previewSlug]);

  function goToStep(next: StepNumber) {
    setLocalError("");
    if (next > 1) {
      const currentName = (nameInputRef.current?.value ?? previewName).trim();
      if (!currentName) {
        setLocalError("Escribe el nombre comercial de tu restaurante para continuar.");
        setStep(1);
        nameInputRef.current?.focus();
        return;
      }
    }
    if (next === 2) {
      setStep2Mounted(true);
    }
    setStep(next);
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    setLocalError("");
    const currentName = (nameInputRef.current?.value ?? previewName).trim();
    if (!currentName) {
      event.preventDefault();
      setLocalError("Falta el nombre comercial de tu restaurante en el Paso 1.");
      setStep(1);
      nameInputRef.current?.focus();
      return;
    }

    const managerName = (branchNameRef.current?.value ?? "").trim();
    const managerEmail = (branchEmailRef.current?.value ?? "").trim();
    if (!managerName || !managerEmail) {
      event.preventDefault();
      setLocalError("Completa el nombre y el correo del responsable de la sucursal.");
      setStep(3);
      if (!managerName) branchNameRef.current?.focus();
      else branchEmailRef.current?.focus();
    }
  }

  if (state.success) {
    return (
      <div className="onboarding-enter relative overflow-hidden rounded-[28px] border border-[var(--primary-200)] bg-gradient-to-br from-[#0b1f36] via-[#12355b] to-[#16426f] p-6 text-white shadow-[var(--shadow-panel)] sm:p-10">
        {/* Decorative celebratory confetti dots */}
        <span className="onboarding-confetti pointer-events-none absolute left-[12%] top-6 h-3 w-1.5 rounded-full bg-[#c7f000]" />
        <span className="onboarding-confetti pointer-events-none absolute left-[28%] top-4 h-2.5 w-2.5 rounded-full bg-amber-300 [animation-delay:0.6s]" />
        <span className="onboarding-confetti pointer-events-none absolute right-[24%] top-6 h-3 w-1.5 rounded-full bg-[#c7f000] [animation-delay:1.1s]" />
        <span className="onboarding-confetti pointer-events-none absolute right-[12%] top-8 h-2.5 w-2.5 rounded-full bg-white/80 [animation-delay:1.6s]" />

        <div className="grid items-center gap-8 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="relative flex flex-col items-center justify-center">
            <div className="pointer-events-none absolute h-64 w-64 rounded-full bg-[#c7f000]/18 blur-3xl" />
            <Image
              alt="Celebración de restaurante abierto en Yopido"
              className="onboarding-float relative z-10 h-56 w-56 object-contain drop-shadow-[0_24px_40px_rgba(0,0,0,0.35)] [mask-image:radial-gradient(circle,black_62%,transparent_98%)] sm:h-72 sm:w-72"
              height={288}
              priority
              src="/images/onboarding/step-4-celebration.webp"
              width={288}
            />
          </div>

          <div className="space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#c7f000]/15 px-4 py-1.5 text-xs font-black uppercase tracking-[0.14em] text-[#c7f000] ring-1 ring-[#c7f000]/40">
              <PartyPopper className="h-4 w-4" />
              ¡Bienvenido a Yopido!
            </span>

            <div>
              <h2 className="text-2xl font-black tracking-tight text-white sm:text-3xl">{successTitle}</h2>
              <p className="mt-2 text-sm font-medium leading-6 text-white/80">
                Tu sucursal ya quedó creada y lista para operar. Comparte la contraseña temporal con el responsable; en su primer inicio de sesión deberá crear una propia.
              </p>
            </div>

            {state.temporaryPassword ? (
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-[#c7f000]">
                  <KeyRound className="h-3.5 w-3.5" />
                  Contraseña temporal del responsable
                </p>
                <div className="mt-3 grid gap-2 rounded-xl bg-white p-3 text-[var(--color-heading)] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <code className="select-all break-all font-mono text-base font-black">{state.temporaryPassword}</code>
                  <button
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-4 text-sm font-bold text-white transition hover:bg-[var(--primary-dark)]"
                    onClick={() => {
                      navigator.clipboard?.writeText(state.temporaryPassword ?? "");
                      setCopied(true);
                    }}
                    type="button"
                  >
                    {copied ? <Check className="h-4 w-4 text-[#c7f000]" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copiada" : "Copiar"}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="grid gap-2.5 sm:grid-cols-3">
              <NextActionPill icon={<UtensilsCrossed className="h-4 w-4 text-[#c7f000]" />} label="1. Carga tu menú" />
              <NextActionPill icon={<Clock className="h-4 w-4 text-[#c7f000]" />} label="2. Define horarios" />
              <NextActionPill icon={<Wallet className="h-4 w-4 text-[#c7f000]" />} label="3. Abre tu caja" />
            </div>

            <div className="pt-1">
              <button
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#c7f000] px-6 text-sm font-black text-[#0b1f36] shadow-lg transition hover:brightness-95 sm:w-auto"
                onClick={() => router.replace(redirectTo)}
                type="button"
              >
                Entrar a mi panel
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeMeta = STEP_META[step];
  const progressPercent = step === 1 ? 34 : step === 2 ? 68 : 96;
  const displayError = localError || readableCreateError(state.error);

  return (
    <form action={formAction} data-navigation-feedback="off" onSubmit={handleFormSubmit}>
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-panel)] sm:rounded-[28px]">
        <div className="grid lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)]">
          {/* LEFT ILLUSTRATED STORYTELLING PANEL — compact horizontal banner on mobile/tablet, full showcase on desktop */}
          <aside className="relative flex min-w-0 flex-col justify-between overflow-hidden bg-gradient-to-b from-[#12355b] via-[#102d4e] to-[#0b1f36] p-4 text-white sm:p-6 lg:p-7">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#c7f000]/14 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-12 h-56 w-56 rounded-full bg-sky-400/12 blur-3xl" />

            {/* Mobile & Tablet (< lg): compact horizontal illustrated header so form stays above the fold */}
            <div className="relative z-10 space-y-3 lg:hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c7f000]/15 px-3 py-1 text-[11px] font-black uppercase tracking-[0.1em] text-[#c7f000] ring-1 ring-[#c7f000]/35">
                  <Sparkles className="h-3 w-3" />
                  {activeMeta.badge}
                </span>
                <span className="text-xs font-bold text-white/75">{progressPercent}% listo</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c7f000] to-[#e4ff66] transition-all duration-500 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="onboarding-enter flex items-center gap-3.5" key={`mobile-hero-${step}`}>
                <div className="relative shrink-0">
                  <Image
                    alt={activeMeta.imageAlt}
                    className="onboarding-float h-20 w-20 object-contain [mask-image:radial-gradient(circle,black_62%,transparent_98%)] sm:h-24 sm:w-24"
                    height={96}
                    priority
                    src={activeMeta.image}
                    width={96}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-black leading-snug tracking-tight text-white sm:text-xl">
                    {activeMeta.heading}
                  </h2>
                  <p className="mt-1 text-xs font-medium leading-5 text-white/80 sm:text-sm">
                    {activeMeta.story}
                  </p>
                </div>
              </div>
            </div>

            {/* Desktop (lg+): full vertical storytelling showcase */}
            <div className="relative z-10 hidden space-y-5 lg:block">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c7f000]/15 px-3 py-1 text-[11px] font-black uppercase tracking-[0.1em] text-[#c7f000] ring-1 ring-[#c7f000]/35">
                  <Sparkles className="h-3.5 w-3.5" />
                  {activeMeta.badge}
                </span>
                <span className="text-xs font-bold text-white/70">{progressPercent}% listo</span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c7f000] to-[#e4ff66] transition-all duration-500 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {/* Animated 3D Gemini Illustration with seamless radial mask */}
              <div className="onboarding-enter relative mx-auto flex max-w-[240px] items-center justify-center py-1" key={`art-${step}`}>
                <div className="pointer-events-none absolute inset-4 rounded-full bg-[#c7f000]/14 blur-2xl" />
                <SparkleStar className="onboarding-sparkle pointer-events-none absolute left-1 top-3 h-4 w-4 text-[#c7f000]" />
                <SparkleStar className="onboarding-sparkle-delay pointer-events-none absolute bottom-5 right-1 h-3.5 w-3.5 text-[#c7f000]/90" />
                <Image
                  alt={activeMeta.imageAlt}
                  className="onboarding-float relative z-10 h-52 w-52 object-contain [mask-image:radial-gradient(circle,black_62%,transparent_98%)] xl:h-56 xl:w-56"
                  height={224}
                  priority
                  src={activeMeta.image}
                  width={224}
                />
              </div>

              {/* Storytelling headline & copy */}
              <div className="onboarding-enter space-y-2" key={`copy-${step}`}>
                <h2 className="text-[22px] font-black leading-tight tracking-tight text-white xl:text-2xl">
                  {activeMeta.heading}
                </h2>
                <p className="text-sm font-medium leading-6 text-white/78">{activeMeta.story}</p>
              </div>

              {/* Live preview mini-card */}
              <div className="rounded-2xl border border-white/14 bg-white/8 p-3.5 backdrop-blur-sm">
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#c7f000]">Vista previa en vivo</p>
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/14 ring-1 ring-white/20">
                    {logoPreviewUrl ? (
                      <Image alt="Logo del restaurante" className="h-full w-full object-cover" height={44} src={logoPreviewUrl} unoptimized width={44} />
                    ) : (
                      <Store className="h-5 w-5 text-[#c7f000]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-black text-white">
                      {previewName.trim() || "Tu restaurante"}
                    </p>
                    <p className="truncate font-mono text-[11px] text-white/75">
                      yopido.shop/{displaySlug}
                    </p>
                    <p className="text-[11px] font-semibold text-[#c7f000]/90">{previewCity}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive 3-step roadmap */}
            <nav aria-label="Pasos de registro" className="relative z-10 mt-6 hidden space-y-2 border-t border-white/12 pt-5 lg:block">
              {([1, 2, 3] as StepNumber[]).map((num) => {
                const meta = STEP_META[num];
                const isDone = step > num;
                const isCurrent = step === num;
                return (
                  <button
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                      isCurrent
                        ? "bg-white/14 text-white ring-1 ring-[#c7f000]/45"
                        : isDone
                          ? "bg-white/6 text-white/90 hover:bg-white/12"
                          : "text-white/55 hover:bg-white/8 hover:text-white/80"
                    }`}
                    key={num}
                    onClick={() => goToStep(num)}
                    type="button"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                        isDone
                          ? "bg-[#c7f000] text-[#0b1f36]"
                          : isCurrent
                            ? "bg-white text-[#12355b]"
                            : "bg-white/12 text-white/70"
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" /> : num}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-black uppercase tracking-[0.08em]">{meta.shortTitle}</p>
                      <p className="truncate text-xs text-white/70">{meta.shortSubtitle}</p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* RIGHT FORM PANEL */}
          <div className="flex min-w-0 flex-col justify-between p-4 sm:p-6 lg:p-8">
            <div>
              {/* Mobile step tabs */}
              <div className="mb-5 grid grid-cols-3 gap-2 lg:hidden">
                {([1, 2, 3] as StepNumber[]).map((num) => {
                  const isDone = step > num;
                  const isCurrent = step === num;
                  return (
                    <button
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-black transition ${
                        isCurrent
                          ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                          : isDone
                            ? "border-[var(--primary-200)] bg-[var(--primary-light)] text-[var(--primary)]"
                            : "border-[var(--border)] bg-[var(--color-surface)] text-[var(--muted)]"
                      }`}
                      key={num}
                      onClick={() => goToStep(num)}
                      type="button"
                    >
                      {isDone ? <Check className="h-3.5 w-3.5" /> : <span>{num}.</span>}
                      <span>{STEP_META[num].shortTitle}</span>
                    </button>
                  );
                })}
              </div>

              {displayError ? (
                <div
                  className="mb-5 rounded-2xl border border-[var(--color-danger-soft)] bg-[var(--color-danger-soft)] p-4 text-sm font-semibold text-[var(--color-danger-strong)]"
                  role="alert"
                >
                  {displayError}
                </div>
              ) : null}

              {/* STEP 1: IDENTIDAD Y MARCA (Always mounted so FormData keeps all inputs & files) */}
              <div className={step === 1 ? "onboarding-enter space-y-5" : "hidden"}>
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-[var(--primary)]">Paso 1 de 3</p>
                  <h3 className="mt-1 text-2xl font-black text-[var(--color-heading)]">{title}</h3>
                  <p className="mt-1 text-sm font-medium leading-6 text-[var(--color-secondary-text)]">{description}</p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <FieldLabel label="Nombre comercial *">
                    <Input
                      defaultValue={values.name}
                      name="name"
                      onChange={(e) => setPreviewName(e.target.value)}
                      placeholder="Ej. La Parrilla del Valle"
                      ref={nameInputRef}
                      required
                    />
                  </FieldLabel>

                  <FieldLabel label="Enlace público (slug)">
                    <Input
                      defaultValue={values.slug}
                      name="slug"
                      onChange={(e) => setPreviewSlug(e.target.value)}
                      placeholder={slugifyPreview(previewName) || "ej. cafeteria-luna"}
                    />
                  </FieldLabel>

                  <FieldLabel label="WhatsApp para pedidos">
                    <Input defaultValue={values.whatsapp} name="whatsapp" placeholder="Ej. 70001234" />
                  </FieldLabel>

                  <FieldLabel label="Ciudad">
                    <Select
                      defaultValue={values.city || "Cochabamba"}
                      name="city"
                      onChange={(e) => setPreviewCity(e.target.value)}
                    >
                      {restaurantLocationOptions.map((location) => (
                        <option key={location} value={location}>
                          {location}
                        </option>
                      ))}
                    </Select>
                  </FieldLabel>

                  <FieldLabel label="Rubro principal">
                    <Select
                      defaultValue={selectedBusinessType}
                      name="businessType"
                      onChange={(e) => setSelectedBusinessType(e.target.value as BusinessType)}
                    >
                      {restaurantBusinessTypeOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </FieldLabel>

                  <FieldLabel label="Subcategoría pública">
                    <Select defaultValue={publicCategory} name="publicCategory">
                      {restaurantBusinessTypeOptions.map((option) => (
                        <optgroup key={option.value} label={option.label}>
                          {categoriesForBusinessType(option.value).map((category) => (
                            <option key={category.value} value={category.value}>
                              {category.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </Select>
                  </FieldLabel>

                  <div className="grid gap-4 md:col-span-2 xl:grid-cols-2">
                    <CompressedImageInput
                      help="Recomendado: cuadrado 800 x 800 px."
                      label="Logo"
                      name="logoFile"
                      onPreviewUrlChange={setLogoPreviewUrl}
                      previewClassName="aspect-square"
                    />
                    <CompressedImageInput
                      help="Recomendado: 1600 x 900 px. Sin texto pequeño."
                      label="Banner"
                      name="bannerFile"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <FieldLabel label="Descripción breve de tu negocio">
                      <Textarea
                        defaultValue={values.description}
                        name="description"
                        placeholder="Cuéntale a tus clientes qué platos o productos son tu especialidad..."
                      />
                    </FieldLabel>
                  </div>
                </div>
              </div>

              {/* STEP 2: UBICACIÓN Y MAPA */}
              <div className={step === 2 ? "onboarding-enter space-y-5" : "hidden"}>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.12em] text-[var(--primary)]">
                    <MapPin className="h-3.5 w-3.5" />
                    Paso 2 de 3
                  </p>
                  <h3 className="mt-1 text-2xl font-black text-[var(--color-heading)]">¿Dónde está tu restaurante?</h3>
                  <p className="mt-1 text-sm font-medium leading-6 text-[var(--color-secondary-text)]">
                    Agrega tu dirección y ajusta el pin en el mapa para que los clientes y repartidores lleguen sin perderse.
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <FieldLabel label="Dirección">
                    <Input defaultValue={values.address} name="address" placeholder="Av. América #420" />
                  </FieldLabel>
                  <FieldLabel label="Referencia o zona">
                    <Input defaultValue={values.addressReference} name="addressReference" placeholder="Ej. Frente al parque, local esquina" />
                  </FieldLabel>
                  <div className="md:col-span-2">
                    {step2Mounted ? (
                      <GoogleLocationFields
                        defaultLatitude={values.latitude ? Number(values.latitude) : undefined}
                        defaultLongitude={values.longitude ? Number(values.longitude) : undefined}
                        defaultMapsUrl={values.mapsUrl}
                        hideCoordinateInputs
                        hideMapsUrlInput
                        label="Ubicación exacta del negocio"
                        showMapByDefault
                      />
                    ) : (
                      <>
                        {values.latitude ? <input name="latitude" type="hidden" value={values.latitude} /> : null}
                        {values.longitude ? <input name="longitude" type="hidden" value={values.longitude} /> : null}
                        {values.mapsUrl ? <input name="mapsUrl" type="hidden" value={values.mapsUrl} /> : null}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* STEP 3: RESPONSABLE Y APERTURA */}
              <div className={step === 3 ? "onboarding-enter space-y-5" : "hidden"}>
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3fad4] px-3 py-1 text-xs font-black text-[#3f5b00]">
                    <UserCheck className="h-3.5 w-3.5" />
                    ¡Último paso para unirte a yopido.shop!
                  </span>
                  <h3 className="mt-2 text-2xl font-black text-[var(--color-heading)]">Usuario del panel de esta sucursal</h3>
                  <p className="mt-1 text-sm font-medium leading-6 text-[var(--color-secondary-text)]">
                    Este usuario entra desde /admin/login solo a esta sucursal. Como dueño mantienes tu panel general para ver todas tus sucursales.
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <FieldLabel label="Nombre del responsable *">
                    <Input
                      defaultValue={values.branchUserName}
                      name="branchUserName"
                      placeholder="Nombre completo del responsable"
                      ref={branchNameRef}
                      required
                    />
                  </FieldLabel>
                  <FieldLabel label="Correo del responsable *">
                    <Input
                      defaultValue={values.branchUserEmail}
                      name="branchUserEmail"
                      placeholder="responsable@sucursal.com"
                      ref={branchEmailRef}
                      required
                      type="email"
                    />
                  </FieldLabel>
                </div>

                <div className="flex gap-3 rounded-2xl border border-[var(--color-warning)] bg-[var(--color-warning-soft)] p-4 text-sm font-semibold leading-6 text-[var(--color-warning-strong)]">
                  <Mail className="mt-0.5 h-5 w-5 shrink-0" />
                  <p>
                    Usa un correo real del responsable. Luego podrá vincular Google con ese mismo correo; si escribes un correo inventado, no podrá usar acceso con Google.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--color-surface)] p-4 text-sm font-semibold leading-6 text-[var(--color-body)]">
                    <p className="text-xs font-black uppercase tracking-[0.1em] text-[var(--primary)]">Acceso seguro</p>
                    <p className="mt-1">
                      Generaremos una contraseña temporal segura para este responsable. Cópiala al terminar; en su primer ingreso creará la suya.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[var(--primary-200)] bg-[var(--primary-light)] p-4 text-sm font-semibold leading-6 text-[var(--primary-dark)]">
                    <p className="text-xs font-black uppercase tracking-[0.1em] text-[var(--primary)]">Tarifa Full transparente</p>
                    <p className="mt-1">
                      Primera sucursal: <strong>Bs 450/mes</strong>. Cada sucursal adicional habilitada: <strong>Bs 199/mes</strong>.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* FOOTER NAVIGATION */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
              {step > 1 ? (
                <button
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-white px-5 text-sm font-bold text-[var(--color-heading)] transition hover:bg-[var(--color-hover)]"
                  onClick={() => goToStep((step - 1) as StepNumber)}
                  type="button"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Volver
                </button>
              ) : (
                <p className="text-xs font-semibold text-[var(--muted)]">Toma menos de 2 minutos · Sin tarjeta ahora</p>
              )}

              {step === 1 ? (
                <Button
                  className="min-h-12 w-full sm:w-auto"
                  key="step-1-next"
                  onClick={(event) => {
                    event.preventDefault();
                    goToStep(2);
                  }}
                  type="button"
                >
                  Continuar a ubicación
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : step === 2 ? (
                <Button
                  className="min-h-12 w-full sm:w-auto"
                  key="step-2-next"
                  onClick={(event) => {
                    event.preventDefault();
                    goToStep(3);
                  }}
                  type="button"
                >
                  Continuar al último paso
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button className="min-h-12 w-full sm:w-auto" disabled={pending} key="step-3-submit" type="submit">
                  {pending ? null : <Building2 className="h-4 w-4" />}
                  {pending ? "Creando restaurante..." : submitLabel}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {pending ? (
        <BrandLoadingOverlay
          title="Preparando tu restaurante"
          description="Estamos configurando tu sucursal y acceso inicial en yopido.shop..."
          zIndexClassName="z-[120]"
        />
      ) : null}
    </form>
  );
}

function FieldLabel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-xs font-black uppercase tracking-[0.1em] text-[var(--muted)]">{label}</p>
      {children}
    </div>
  );
}

function NextActionPill({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/14 bg-white/8 px-3 py-2.5 text-xs font-bold text-white">
      {icon}
      <span>{label}</span>
    </div>
  );
}

function SparkleStar({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
    </svg>
  );
}
