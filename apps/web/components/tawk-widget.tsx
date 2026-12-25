import { cmsEnabled } from "@/lib/cms-enabled";
import { loadTawkSettingsCached } from "@/lib/plugins/tawk-host";
import { TawkChatLoader } from "./tawk-chat-loader";

/** Server part: reads the saved Tawk.to settings (cached) and hands them to the client widget. */
export async function TawkWidget() {
  if (!cmsEnabled) return null;
  const settings = await loadTawkSettingsCached();
  return <TawkChatLoader settings={settings} />;
}
