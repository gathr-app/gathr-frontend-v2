import { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { handleError } from "./helpers";
import { InstagramDetails, UserProps, UserRemoteDetails } from "./interfaces";
import { retrieveInstagramProfile } from "./api/instagram";
import { TokenResponse } from "expo-auth-session";
import { getFirestore } from "@react-native-firebase/firestore";

const getUserRemoteDetails = async (authUser: FirebaseAuthTypes.User): Promise<UserRemoteDetails | null> => {
  try {
    const firestore = getFirestore();
    const [doc, snapshot] = await Promise.all([
      firestore.collection("users").doc(authUser.uid).get(),
      firestore.collection("memberMappings").where("by", "==", authUser.email).get()
    ])
    const data = doc.data();
    const following = snapshot.docs.map((doc) => doc.data().on as string);
    if (data === undefined) {
      return {
        gradYear: String(new Date().getFullYear()),
        major: "Accounting",
        tags: [],
        following: [],
      }
    }
    return {
      gradYear: data.gradYear,
      major: data.major,
      tags: data.tags,
      following: following,
    }
  } catch (error) {
    handleError(error);
    return null;
  }
}

export const setUserFromAuthUser: (authUser: FirebaseAuthTypes.User, setUserState: React.Dispatch<React.SetStateAction<UserProps>>) => Promise<void> = async (authUser, setUserState) => {
  const email = authUser?.email;
  const name = authUser?.displayName ?? "User, User"; // default for app store verification
  if (!email) {
    handleError("Could not retrieve email");
    return;
  }
  const idToken = await authUser.getIdTokenResult();
  const igToken = idToken.claims?.ig as string | undefined;
  let igDetails: InstagramDetails | null = null;
  let userDetails: UserRemoteDetails | null;
  if (igToken !== undefined) {
    [igDetails, userDetails] = await Promise.all([
      retrieveInstagramProfile(igToken),
      getUserRemoteDetails(authUser),
    ]);
  } else {
    userDetails = await getUserRemoteDetails(authUser);
  }
  if (userDetails === null) return;
  setUserState((current) => {
    return {
      ...current,
      name: name,
      email: email,
      gradYear: userDetails.gradYear,
      major: userDetails.major,
      tags: userDetails.tags,
      following: userDetails.following,
      igToken: igToken ?? null,
      igPictureUrl: igDetails?.profilePictureUrl ?? null,
      igUserId: igDetails?.userId ?? null,
      igUsername: igDetails?.username ?? null,
      igDisplayName: igDetails?.name ?? null,
    };
  });
}