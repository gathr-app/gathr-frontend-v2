import { cssInterop } from "nativewind";
import { Image } from "expo-image";
import ContextMenu from "react-native-context-menu-view";

cssInterop(Image, { className: "style" });
cssInterop(ContextMenu, { className: "style" });