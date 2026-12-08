import api from "@/lib/api";

export const SETTINGS_KEY = ["settings"];

const data = (response) => response.data.data;

export const getSettings = () => api.get("/api/settings").then(data);

export const updateSettings = (values) => api.patch("/api/settings", values).then(data);

export const uploadLogo = (file) => api.postForm("/api/settings/logo", { logo: file }).then(data);

export const deleteLogo = () => api.delete("/api/settings/logo").then(data);
