import { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { handleError } from "./helpers";
import { InstagramDetails, ProfileCacheItem, UserProps, UserRemoteDetails } from "./interfaces";
import { retrieveInstagramProfile } from "./api/instagram";
import { getFirestore } from "@react-native-firebase/firestore";
import { ProfileCache } from "./cache";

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
};

export const setUserFromAuthUser: (authUser: FirebaseAuthTypes.User, setUserState: React.Dispatch<React.SetStateAction<UserProps>>) => Promise<void> = async (authUser, setUserState) => {
  const email = authUser?.email;
  const name = authUser?.displayName ?? "User, User"; // default for app store verification
  if (!email) {
    handleError("Could not retrieve email");
    return;
  }
  const idToken = await authUser.getIdTokenResult();
  const igToken = idToken.claims?.ig as string | undefined;
  const orgId = idToken.claims?.o as string | undefined;
  const retrieveInstagramProfilePromise = igToken !== undefined ? retrieveInstagramProfile(igToken) : Promise.resolve(null);
  const getOrgDetailsPromise = orgId !== undefined ? ProfileCache.getProfileById(orgId) : Promise.resolve(null);
  const [igDetails, orgDetails, userDetails] = await Promise.all([
    retrieveInstagramProfilePromise,
    getOrgDetailsPromise,
    getUserRemoteDetails(authUser),
  ]);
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
      orgId: orgId ?? null,
      username: orgDetails?.username ?? null,
      displayName: orgDetails?.name ?? null,
      pictureUrl: orgDetails?.profilePicUrl ?? null,
      igToken: igToken ?? null,
      igPictureUrl: igDetails?.profilePictureUrl ?? null,
      igUserId: igDetails?.userId ?? null,
      igUsername: igDetails?.username ?? null,
      igDisplayName: igDetails?.name ?? null,
    };
  });
}