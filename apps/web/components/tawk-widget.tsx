import { loadTawkSettingsCached } from "@/lib/plugins/tawk-host";
import { TawkChatLoader } from "./tawk-chat-loader";

/** Server part: reads the saved Tawk.to settings (cached) and hands them to the client widget. */
export async function TawkWidget() {
  const settings = await loadTawkSettingsCached();
  return <TawkChatLoader settings={settings} />;
}
