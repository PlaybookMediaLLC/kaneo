# @quills/react-native (React Native & Expo)

Embed Kaneo's Quills AI Support Agent in React Native and Expo apps (iOS & Android):

- **`buildReactNativeWidgetHtml` + `rnBridgeScripts`:** Renders the Quills widget inside an ephemeral (`incognito`) `react-native-webview` with full bidirectional event bridging, deep linking, and external link interception via `expo-web-browser` / `Linking`.
- **`QuillsNativeClient`:** Zero-dependency TypeScript client for headless native support UIs (conversations, replies, deterministic human handoff, KB Ask, team presence, unread count, SHA-256 PoW challenge solver, and server-side `DELETE /widget/session` revocation).

## Security

Never place `QUILLS_WIDGET_SECRET` in `EXPO_PUBLIC_*` or app code. Pass an `identityToken` callback that fetches a short-lived HS256 JWT from your authenticated backend (or omit for anonymous visitors).

## WebView Example (Expo / React Native)

```tsx
import { useRef } from "react";
import { Linking } from "react-native";
import { WebView } from "react-native-webview";
import {
  buildReactNativeWidgetHtml,
  parseBridgeMessage,
  rnBridgeScripts,
} from "@quills/react-native";

const config = {
  instanceUrl: "https://support.example.com",
  workspace: "your-workspace",
  mode: "support" as const,
};

export function SupportScreen({ fetchToken }: { fetchToken: () => Promise<string | null> }) {
  const webViewRef = useRef<WebView>(null);
  return (
    <WebView
      ref={webViewRef}
      incognito
      originWhitelist={["https://*"]}
      source={{
        html: buildReactNativeWidgetHtml(config, { initialView: "chat" }),
        baseUrl: config.instanceUrl,
      }}
      onMessage={async (event) => {
        const msg = parseBridgeMessage(event.nativeEvent.data);
        if (msg?.type === "ready") {
          const token = await fetchToken();
          webViewRef.current?.injectJavaScript(rnBridgeScripts.identify(token));
        }
      }}
      onShouldStartLoadWithRequest={(req) => {
        if (req.url.startsWith(config.instanceUrl)) return true;
        if (/^https?:\/\//.test(req.url)) void Linking.openURL(req.url);
        return false;
      }}
    />
  );
}
```
