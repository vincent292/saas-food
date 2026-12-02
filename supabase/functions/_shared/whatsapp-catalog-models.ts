export const catalogPilotModels = ["off", "luna", "spark", "gemini"] as const;
export type CatalogPilotModel = (typeof catalogPilotModels)[number];

export const catalogPilotLabels: Record<CatalogPilotModel, string> = {
  off: "Piloto pausado",
  luna: "GPT-6 Luna",
  spark: "Muse Spark 1.3 Contributor",
  gemini: "Gemini 3.1 Flash-Lite",
};

export const catalogPilotKeyNames: Record<Exclude<CatalogPilotModel, "off">, string> = {
  luna: "WHATSAPP_LUNA_API_KEY",
  spark: "WHATSAPP_META_API_KEY",
  gemini: "WHATSAPP_GEMINI_API_KEY",
};
