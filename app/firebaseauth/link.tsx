import { useEffect } from "react";
import { useRouter } from "expo-router";

const FirebaseAuthRedirect = () => {
  const router = useRouter();

  useEffect(() => {
    router.dismiss();
  }, []);

  return null;
};

export default FirebaseAuthRedirect;
