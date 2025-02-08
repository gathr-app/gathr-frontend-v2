import * as Linking from "expo-linking";

export const redirectSystemPath = ({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) => {
  const allowedPaths = [
    "settings",
  ];
  const parsedPath = Linking.parse(path);
  if (
    path.slice(0, 12) !== "gathr://app/" ||
    parsedPath.hostname !== "app" ||
    parsedPath.path === null ||
    !allowedPaths.includes(parsedPath.path)
  ) {
    return "/";
  }
  const destination = path.slice(12);
  console.log(initial)
  if (initial) {
    return `/?destination=${encodeURIComponent(destination)}`;
  } else {
    return destination;
  }
};