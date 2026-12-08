import { createElement, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";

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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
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
    const handler = (event: MessageEvent) => {
      try {
        const data =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (
          data &&
          (data.type === "mapReady" ||
            data.type === "mapClick" ||
            data.type === "regionClicked" ||
            data.type === "mapError")
        ) {
          if (data.type === "mapReady") {
            iframeRef.current?.contentWindow?.postMessage(
              JSON.stringify(payload),
              "*",
            );
          }
          onEvent(data as MapBridgeEvent);
        }
      } catch {
        // Ignore unrelated browser postMessages
      }
    };

    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [onEvent, payload]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify(payload), "*");
  }, [payload]);

  return (
    <View style={styles.container}>
      {createElement("iframe", {
        ref: iframeRef,
        srcDoc: html,
        title: "Van Mitra India GeoFence Map",
        style: {
          width: "100%",
          height: "100%",
          border: "none",
          borderRadius: 16,
          backgroundColor: "#040b07",
        },
      })}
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
});
