import * as Linking from "expo-linking";

export const redirectSystemPath = ({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) => {
  if (initial) {
    return `/?destination=${encodeURIComponent(path)}`;
  } else {
    return null;
  }
};