import { headers } from "next/headers";
import { userAgent } from "next/server";
import { ChatApp } from "@/components/ChatApp";

export default async function Page() {
  const headersList = await headers();
  const { device, os, browser } = userAgent({ headers: headersList });
  const isMobileDevice = device.type === "mobile" || device.type === "tablet";

  console.log(
    `[device] type=${device.type ?? "desktop"} vendor=${device.vendor ?? "unknown"} model=${device.model ?? "unknown"} os=${os.name ?? "unknown"} ${os.version ?? ""} browser=${browser.name ?? "unknown"} ${browser.version ?? ""}`,
  );

  return <ChatApp isMobileDevice={isMobileDevice} />;
}
