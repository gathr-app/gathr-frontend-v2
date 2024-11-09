import { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { handleError } from "./helpers";
import { InstagramDetails, UserProps } from "./interfaces";
import { retrieveInstagramProfile } from "./api/instagram";
import { TokenResponse } from "expo-auth-session";

export const setUserFromAuthUser: (authUser: FirebaseAuthTypes.User, setUserState: React.Dispatch<React.SetStateAction<UserProps>>, azureDetails?: TokenResponse | null) => Promise<void> = async (authUser, setUserState, azureDetails = null) => {
  const email = authUser?.email;
  const name = authUser?.displayName;
  if (!email || !name) {
    handleError("Could not retrieve either name or email");
    return;
  }
  const idToken = await authUser.getIdTokenResult();
  const igToken = idToken.claims?.ig as string | undefined;
  let igDetails: InstagramDetails | null = null;
  if (igToken !== undefined) {
    igDetails = await retrieveInstagramProfile(igToken);
  }
  const azureAccessToken = azureDetails?.accessToken ?? null;
  const azureRefreshToken = azureDetails?.refreshToken ?? null;
  setUserState((current) => {
    return {
      ...current,
      azureAccessToken,
      azureRefreshToken,
      name: name,
      email: email,
      igToken: igToken ?? null,
      igPictureUrl: igDetails?.profilePictureUrl ?? null,
      igUserId: igDetails?.userId ?? null,
      igUsername: igDetails?.username ?? null,
      igDisplayName: igDetails?.name ?? null,
    };
  });
}