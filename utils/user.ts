import { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { handleError } from "./helpers";
import { UserProps, UserRemoteDetails } from "./interfaces";
import { IgPostLoader, retrieveInstagramProfile } from "./api/instagram";
import { getFirestore } from "@react-native-firebase/firestore";
import { MemberListCache, ProfileCache, RsvpCache } from "./cache";
import auth from "@react-native-firebase/auth";
import { AttendanceAnalyticsHandler, CreatedPostLoader, FormResponseHandler, JoinedOrgLoader, setLicensedOrgClaimsIfPresent } from "./api/org";
import { UpcomingEventPostLoader } from "./api/feed";
import { SearchManager } from "./api/search";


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

export const setUserFromAuthUser = async (authUser: FirebaseAuthTypes.User, setUserState: React.Dispatch<React.SetStateAction<UserProps>>) => {
  const email = authUser?.email;
  const name = authUser?.displayName ?? "User, User"; // default for app store verification
  if (!email) {
    handleError("Could not retrieve email");
    return;
  }
  const idToken = await authUser.getIdTokenResult(true);
  const igToken = idToken.claims?.ig as string | undefined;
  let orgId = idToken.claims?.o as string | undefined;
  if (!orgId) {
    const isOrg = await setLicensedOrgClaimsIfPresent();
    if (isOrg) {
      const idToken_ = await auth().currentUser?.getIdTokenResult(true);
      orgId = idToken_?.claims?.o as string | undefined;
    }
  }
  // the below to loaders are used across many views and need to be initialzed with email at as soon as user is authenticated
  ProfileCache.setEmail(email);
  JoinedOrgLoader.setEmail(email);
  UpcomingEventPostLoader.setEmail(email);
  SearchManager.setEmail(email);
  RsvpCache.setEmail(email);
  const retrieveInstagramProfilePromise = igToken !== undefined ? retrieveInstagramProfile(igToken) : Promise.resolve(null);
  const getOrgDetailsPromise = orgId !== undefined ? ProfileCache.getProfileById(orgId, true) : Promise.resolve(null); // getProfileById with refresh due to forced follow your own org
  const [igDetails, orgDetails, userDetails] = await Promise.all([
    retrieveInstagramProfilePromise,
    getOrgDetailsPromise,
    getUserRemoteDetails(authUser),
  ]);
  if (igToken && igDetails?.userId && orgId) {
    IgPostLoader.setCredentials(igDetails.userId, igToken, orgId);
  }
  if (orgId) {
    MemberListCache.setCredentials(orgId);
    AttendanceAnalyticsHandler.setCredentials(orgId);
    CreatedPostLoader.setCredentials(orgId);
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
      orgId: orgId ?? null,
      orgShortName: orgDetails?.shortName ?? null,
      orgFullName: orgDetails?.fullName ?? null,
      orgPictureUrl: orgDetails?.profilePicUrl ?? null,
      igToken: igToken ?? null,
      igPictureUrl: igDetails?.profilePictureUrl ?? null,
      igUserId: igDetails?.userId ?? null,
      igUsername: igDetails?.username ?? null,
      igDisplayName: igDetails?.name ?? null,
    };
  });
}