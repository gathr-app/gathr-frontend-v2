import { ActivityIndicator, ActivityIndicatorProps } from "react-native";

export const Spinner: React.FC<ActivityIndicatorProps> = ({ color="white", ...props }) => <ActivityIndicator className={props.className ?? "m-auto"} color={color} />;