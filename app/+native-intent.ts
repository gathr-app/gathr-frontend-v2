import * as Linking from "expo-linking";

export const redirectSystemPath = ({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) => {
  const editedPath = path.replace("https://getgathr.app/", "gathr://"); // handle universal link same as deep link
  const allowedPaths = [
    "settings",
    "home",
  ];
  const parsedPath = Linking.parse(editedPath);
  if (
    editedPath.slice(0, 12) !== "gathr://app/" ||
    parsedPath.hostname !== "app" ||
    parsedPath.path === null ||
    !allowedPaths.includes(parsedPath.path)
  ) {
    return "/";
  }
  const destination = editedPath.slice(12);
  if (initial) {
    return `/?destination=${encodeURIComponent(destination)}`;
  } else {
    return destination;
  }
};