import { useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

import type { GeoCoordinate } from "@/services/types";
import type { IndiaFarmRegion, MovingFarmAnimal } from "@/services/geofence";
import { buildIndiaLeafletHtml } from "./indiaMapHtml";

export interface MapBridgeEvent {
  type: "mapReady" | "mapClick" | "regionClicked" | "mapError";
  latitude?: number;
  longitude?: number;
  zoom?: number;
  regionId?: string;
  message?: string;
}

export interface IndiaMapFrameProps {
  mode: "select_region" | "outline";
  mapStyle: "street" | "satellite";
  view: { key: string; latitude: number; longitude: number; zoom: number };
  regions: IndiaFarmRegion[];
  polygon: GeoCoordinate[];
  animals: MovingFarmAnimal[];
  onEvent: (event: MapBridgeEvent) => void;
}

export function IndiaMapFrame({
  mode,
  mapStyle,
  view,
  regions,
  polygon,
  animals,
  onEvent,
}: IndiaMapFrameProps) {
  const webViewRef = useRef<WebView | null>(null);
  const html = useMemo(() => buildIndiaLeafletHtml(), []);

  const payload = useMemo(
    () => ({
      type: "syncState",
      mode,
      mapStyle,
      view,
      regions,
      polygon,
      animals,
    }),
    [animals, mapStyle, mode, polygon, regions, view],
  );

  useEffect(() => {
    webViewRef.current?.postMessage(JSON.stringify(payload));
  }, [payload]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data) as MapBridgeEvent;
      if (data.type === "mapReady") {
        webViewRef.current?.postMessage(JSON.stringify(payload));
      }
      onEvent(data);
    } catch {
      // Ignore malformed messages
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={styles.webview}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: 390,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#1f3a28",
    backgroundColor: "#040b07",
  },
  webview: {
    flex: 1,
    backgroundColor: "#040b07",
  },
});
