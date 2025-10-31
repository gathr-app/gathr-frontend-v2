import { showAlert } from "@/utils/helpers";
import { getFirestore } from "@react-native-firebase/firestore";

export const redirectSystemPath = ({ initial }: {
  path: string;
  initial: boolean;
}) => {
  if (initial) {
    return "/";
  } else {
    return null;
  }
};