import { ReactNode } from "react";
import { ViewStyle } from "react-native";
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

export interface FixedSafeAreaViewProps {
  disableBottomSafeArea?: boolean;
  disableTopSafeArea?: boolean;
  children?: ReactNode;
  classes?: string;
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
  eventTitle: string;
  eventStart: Date;
  eventEnd: Date | null;
  rsvpCount: number;
}

export interface IgGathrPostData {
  igPostData: IgPostData;
  gathrPostData: GathrPostData | null;
}

export interface BasePostProps {
  idx: number;
  zoomIdx: number | null;
  setZoomImageData: React.Dispatch<React.SetStateAction<ZoomImageProps | null>>;
  orgUsername: string;
  pfpUri: string | null;
  imageUri: string;
  description: string;
  hideProfile: boolean;
}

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