import { StackAnimationTypes } from "react-native-screens";

export type IsLoggedIn = "yes" | "no" | "unknown";

export interface UserProps {
    name: string;
    idToken: string;
}

export interface GlobalContextProps {
    isLoggedIn: IsLoggedIn;
    setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>;
    user: UserProps | null;
    setUser: React.Dispatch<React.SetStateAction<UserProps | null>>;
    rootLoading: boolean;
    setRootLoading: React.Dispatch<React.SetStateAction<boolean>>;
    navigationAnimation: StackAnimationTypes;
    setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>
}

export interface InstagramOAuthResponse {
    access_token: string;
    user_id: string;
    permissions: string[];
    error_message: string | undefined;
}