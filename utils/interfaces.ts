import { FirebaseFirestoreTypes } from "@react-native-firebase/firestore";
import { FirebaseStorageTypes } from "@react-native-firebase/storage";
import { ImageSource } from "expo-image";
import { ReactNode } from "react";
import { AppStateStatus, TouchableOpacityProps, ViewProps } from "react-native";
import { StackAnimationTypes } from "react-native-screens";

export type IsLoggedIn = "yes" | "no" | "unknown";
export type FeedFilterChoice = "Your Interests" | "Your Orgs" | "Events Today" | "All" | "_org" | "_interest";
export type ExtendedPermissionStatus = "granted" | "denied" | "undetermined" | "full";
export type RsvpStatus = "accepted" | "declined" | "tentative" | "notResponded" | "notInvited";

export interface UserProps {
  name: string;
  email: string;
  gradYear: string;
  major: string;
  tags: string[];
  following: string[];
  orgId: string | null;
  orgFullName: string | null;
  orgShortName: string | null;
  pictureUrl: string | null;
  igUserId: string | null;
  igDisplayName: string | null;
  igUsername: string | null;
  igPictureUrl: string | null;
  igToken: string | null;
}

export interface UserRemoteDetails {
  gradYear: string;
  major: string;
  tags: string[];
  following: string[];
}

export interface GlobalContextProps {
  isLoggedIn: IsLoggedIn;
  setIsLoggedIn: React.Dispatch<React.SetStateAction<IsLoggedIn>>;
  user: UserProps;
  setUser: React.Dispatch<React.SetStateAction<UserProps>>;
  navigationAnimation: StackAnimationTypes;
  setNavigationAnimation: React.Dispatch<React.SetStateAction<StackAnimationTypes>>;
  navigationDismissDisabled: boolean;
  setNavigationDismissDisabled: React.Dispatch<React.SetStateAction<boolean>>;
  isCreateOptionHidden: boolean;
  setIsCreateOptionHidden: React.Dispatch<React.SetStateAction<boolean>>;
  appStates: {
    last: AppStateStatus;
    current: AppStateStatus;
  };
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

export interface SpacerProps {
  horizontal?: boolean;
  size?: number | "auto";
}

export interface FixedSafeAreaViewProps extends ViewProps {
  disableBottomSafeArea?: boolean;
  disableTopSafeArea?: boolean;
}

export interface IgPostData {
  igMediaId: string;
  igCaption: string | null;
  igMediaProductType: "AD" | "FEED" | "STORY" | "REELS";
  igPermalink: string;
  igMediaUrls: MediaUrlItem[];
  igThumbUrl: string;
}

export interface MediaUrlItem {
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  type: "image" | "video";
  storageIdx: number;
}

export interface GathrPostData {
  mediaId: string;
  orgId: string;
  title: string;
  description: string | null;
  mediaUrls: MediaUrlItem[];
  startDate: number;
  endDate: number;
  location: string;
  tags: string[];
  permalink: string;
  docId: string;
  createdAt?: FirebaseFirestoreTypes.Timestamp;
}

export interface IgGathrPostData {
  igPostData: IgPostData | null;
  gathrPostData: GathrPostData | null;
  rsvpItem: RsvpItem | null;
}

export interface BasePostInternalProps {
  idx: number;
  zoomIdx: number | null;
  setZoomImageData: React.Dispatch<React.SetStateAction<ZoomImageProps | null>>;
}

export interface BasePostExternalProps {
  profileCache: ProfileCacheItem;
  gathrPostData: GathrPostData;
  rsvpStatus: RsvpStatus;
}

export interface BasePostProps extends BasePostInternalProps, BasePostExternalProps { }

export interface ZoomImageProps {
  idx: number;
  imageSource: ImageSource | null;
  startX: number;
  startY: number;
  size: number;
}

export interface OrgProps {
  shortName?: string;
  description?: string;
  memberCount?: string;
  pfpUrl?: string | null;
  filterType?: FeedFilterChoice;
  filterKey?: string;
  isHomePage?: boolean;
  injectedPost?: string;
}

export interface ProfileCacheItem {
  shortName: string;
  bio: string | null;
  fullName: string;
  profilePicUrl: string;
  memberCount: number;
  tags: string[],
  majors: string[];
  isMember: boolean;
  mostRecentAdmin: string;
  igUserId: string | null;
}

export interface FeedFilter {
  filterType: FeedFilterChoice;
  filterKey: string;
}

export interface PossiblyDisabledButtonProps extends TouchableOpacityProps {
  text: string;
  disabled: boolean;
  action: () => Promise<void>;
  isDanger?: boolean;
}

export interface RemoteEventItem {
  title: string;
  location: string;
  start: Date;
  end: Date;
  docId: string;
  id: string;
  rsvpStatus: RsvpStatus;
  isCancelled: boolean;
}

export interface RsvpItem {
  accepted: string[];
  declined: string[];
  tentative: string[];
  notResponded: string[];
  formId: string;
  startDateWithEntropy: number;
  points: number;
}

export interface ShowedUpItem {
  email: string;
  timestamp: Date;
  name: string,
  additionalData?: Record<string, string | string[]>
}

export interface AttendancePerson {
  rsvpStatus: RsvpStatus;
  email: string;
  name: string;
  isMember: boolean;
  showedUp: boolean;
  showedUpTime: Date | null;
  additionalData: Record<string, string | string[]>;
}

export type UploadStatus = "idle" | "uploading" | "completed" | "error";
export interface MediaUploadItem {
  uri: string;
  renderUri: string;
  type: "image" | "video"
  width: number;
  height: number;
  uploadStatus: UploadStatus;
  uploadPercentage: number;
  uploadTask: FirebaseStorageTypes.Task[] | null;
  storageIdx: number;
  _uuid: string;
};