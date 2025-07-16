import { cssInterop } from "nativewind";
import { Image } from "expo-image";
import ContextMenu from "react-native-context-menu-view";
import { Circle } from "react-native-svg";

// if you find that nativewind styles are not working for a component, try this
// this often needs to be done for most 3rd party components
cssInterop(Image, { className: "style" });
cssInterop(ContextMenu, { className: "style" });