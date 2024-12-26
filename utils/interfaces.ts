import { FirebaseFirestoreTypes } from "@react-native-firebase/firestore";
import { ReactNode } from "react";
import { ViewProps } from "react-native";
import { StackAnimationTypes } from "react-native-screens";

export type IsLoggedIn = "yes" | "no" | "partial" | "unknown";
export type FeedFilterChoice = "Recommended" | "Subscribed" | "All" | "_org";

export interface UserProps {
  name: string;
  email: string;
  igUserId: string | null;
  igDisplayName: string | null;
  igUsername: string | null;
  igPictureUrl: string | null;
  igToken: string | null;
  azureAccessToken: string | null;
  azureRefreshToken: string | null;
}

export interface GlobalContextProps {
  isLoggedIn: IsLoggedIn;
  setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>;
  user: UserProps;
  setUser: React.Dispatch<React.SetStateAction<UserProps>>;
  rootLoading: boolean;
  setRootLoading: React.Dispatch<React.SetStateAction<boolean>>;
  navigationAnimation: StackAnimationTypes;
  setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>;
  navigationDismissDisabled: boolean;
  setNavigationDismissDisabled: React.Dispatch<React.SetStateAction<boolean>>;
  isCreateOptionHidden: boolean;
  setIsCreateOptionHidden: React.Dispatch<React.SetStateAction<boolean>>;
  tempData: { [key: string]: any };
}

export interface InstagramOAuthResponse {
  access_token: string;
  user_id: string;
  permissions: string[];
  error_message: string | undefined;
}

export interface InstagramDetails {
  userId: string;
  name: string;
  username: string;
  profilePictureUrl: string | null;
}

export interface TabIconProps {
  iconStr: string;
  iconName: string;
  color: string;
  name: string;
}

export interface HeaderOptionProps {
  headerName: string;
}

export interface SpacerProps {
  horizontal?: boolean;
  size?: number | "auto";
}

export interface FixedSafeAreaViewProps extends ViewProps {
  disableBottomSafeArea?: boolean;
  disableTopSafeArea?: boolean;
}

export interface IgPostData {
  igId: string;
  igCaption: string | null;
  igMediaProductType: "AD" | "FEED" | "STORY" | "REELS";
  igMediaType: "CAROUSEL_ALBUM" | "IMAGE" | "VIDEO";
  igPermalink: string;
  igThumbnailUrl: string | null;
  igMediaUrl: string;
}

export interface GathrPostData {
  igMediaId: string;
  igUserId: string;
  title: string;
  description: string | null;
  imageUrl: string;
  startDate: number;
  endDate: number;
  location: string;
  tags: string[];
  rsvpCount: number;
  createdAt?: FirebaseFirestoreTypes.Timestamp;
}

export interface IgGathrPostData {
  igPostData: IgPostData;
  gathrPostData: GathrPostData | null;
}

export interface BasePostInternalProps {
  idx: number;
  zoomIdx: number | null;
  setZoomImageData: React.Dispatch<React.SetStateAction<ZoomImageProps | null>>;
  hideProfile: boolean;
}

export interface BasePostExternalProps {
  orgUsername: string;
  pfpUri: string | null;
  imageUri: string;
  description: string | null;
  startDate: Date;
  endDate: Date;
  location: string;
}

export interface BasePostProps extends BasePostInternalProps, BasePostExternalProps {}

export interface ZoomImageProps {
  idx: number;
  data: string;
  startX: number;
  startY: number;
  size: number;
}

export interface OrgProps {
  username?: string;
  pfpUrl?: string | null;
}

export interface IgProfileCacheItem {
  username: string;
  description: string | null;
  name: string | null;
  profilePicUrl: string | null;
}

export interface IcsParticipant {
  name: string
  email: string
}