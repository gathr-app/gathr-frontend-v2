import { ActivityIndicator } from "react-native";

export const Spinner: React.FC<{ styles?: string | undefined }> = ({ styles = undefined }) => <ActivityIndicator className={styles ?? "m-auto"} color={"white"} />;