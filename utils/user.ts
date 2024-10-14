import { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { handleError } from "./helpers";
import { InstagramDetails, UserProps } from "./interfaces";
import { retrieveInstagramProfile } from "./api/instagram";

export const setUserFromAuthUser: (authUser: FirebaseAuthTypes.User, setUserState: React.Dispatch<React.SetStateAction<UserProps>>) => Promise<void> = async (authUser, setUserState) => {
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
    setUserState((current) => {
        return {
            ...current,
            name: name,
            email: email,
            igToken: igToken ?? null,
            igPictureUrl: igDetails?.profilePictureUrl ?? null,
            igUserId: igDetails?.userId ?? null,
            igUsername: igDetails?.username ?? null,
        };
    });
}