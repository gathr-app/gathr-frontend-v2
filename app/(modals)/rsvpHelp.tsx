import { Text, TextInput, View, ScrollView, TouchableOpacity, Alert, LayoutAnimation, Animated, useWindowDimensions, Platform } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Icon } from "@rneui/themed";
import ContextMenu from "react-native-context-menu-view";
import * as Haptics from "expo-haptics";
import { Keyboard } from "react-native";
import PagerView from 'react-native-pager-view';

import { useGlobalContext } from "@/app/_layout";
import { GlobalData } from "@/utils/globalData";
import { TagsPill } from "@/components/interestsPill";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags } from "@/utils/constants";
import { IgGathrPostData } from "@/utils/interfaces";
import { createOrUpdatePost, deletePost } from "@/utils/api/feed";
import { IgPostLoader } from "@/utils/api/instagram";
import { sendInviteEmail } from "@/utils/api/azure";
import { InstagramMemberListCache, InstagramProfileCache } from "@/utils/cache";
import CreateUpdateDeletePost from "@/components/createPostTabs/createUpdateDelete";
import Analytics from "@/components/createPostTabs/analytics";
import { DismissHeader } from "@/components/header";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const CreatePostFromIg = () => {

  const [moreOptionsHidden, setModeOptionsHidden] = useState(true);

  return (
    <FixedSafeAreaView disableTopSafeArea className="bg-appBackground flex-1">
      <ScrollView showsVerticalScrollIndicator={false}>
        <DismissHeader headerName="RSVP Help" />
        <Text className="text-appPrimary mt-4 mx-2">Gathr keeps you up-to-date with the following:</Text>
        <View className="flex-row mx-2">
          <Text className="text-appPrimary mr-2">•</Text>
          <Text className="text-appPrimary flex-shrink">Events from organizations you join</Text>
        </View>
        <View className="flex-row mx-2 mb-4">
          <Text className="text-appPrimary mr-2">•</Text>
          <Text className="text-appPrimary flex-shrink">Individual events that you add using the Calendar Button</Text>
        </View>
        <Text className="text-appPrimary mx-2 mb-4">
          When you receive an event invitation, your initial RSVP status is set to{" "}
          <Text className="text-appDanger">Not Responded</Text>
          .{"\n"}The organizations you care about will be greatly benefitted if you RSVP! There are many ways you can do this:
        </Text>
        <Text className="text-appPrimary mx-2 mb-[-4]">Option 1{" "}<Text className="italic">(Recommended)</Text></Text>
        <Text className="text-appPrimary mx-2 font-semibold text-lg">Long-Press the Calendar Notification</Text>
        <Text className="text-appSecondary mx-2 mb-4">You will receive event invites as push notifications from {Platform.OS === "ios" ? "Apple Calendar" : "Google Calendar"}. Long press and click either{" "}<Text className="italic">Accept, Decline, or Maybe</Text>. Easy!</Text>
        <Text className="text-appPrimary mx-2 mb-[-4]">Option 2</Text>
        <Text className="text-appPrimary mx-2 font-semibold text-lg">Use Gathr</Text>
        <Text className="text-appSecondary mx-2 mb-4">Manage all your RSVPs on the Calendar Tab, or RSVP individually on your feed.</Text>
        {!moreOptionsHidden ?
          <>
            <Text className="text-appPrimary mx-2 mb-[-4]">Option 3</Text>
            {Platform.OS === "ios" &&
              <>
                <Text className="text-appPrimary mx-2 font-semibold text-lg">Use a Calendar App</Text>
                <Text className="text-appSecondary mx-2 mb-4">On Apple Calendar find your event and click either{" "}<Text className="italic">Accept, Decline, or Maybe</Text>.{"\n"}On Google Calendar, the same steps apply but with some prior setup—Go to your profile in the top right, click on "Manage accounts on this device" and ensure "UF System Account" is toggled on.</Text>
              </>
            }
            {Platform.OS === "android" &&
              <>
                {/* TODO */}
              </>
            }
            <Text className="text-appPrimary mx-2 mb-[-4]">Option 4</Text>
            <Text className="text-appPrimary mx-2 font-semibold text-lg">Use GatorMail on Your Browser</Text>
            <Text className="text-appSecondary mx-2 mb-4">By default, these invitations are in a folder called{" "}<Text className="italic">Gathr</Text>{" "}to prevent spam.</Text>
            <Text className="text-appPrimary mx-2 mb-[-4]">Option 5</Text>
            <Text className="text-appPrimary mx-2 font-semibold text-lg">Use the Outlook App</Text>
            <Text className="text-appSecondary mx-2 mb-4">Click on the{" "}<Text className="italic">Gathr</Text>{" "}folder and then{" "}<Text className="italic">RSVP</Text>.</Text>
          </> :
          <Text className="text-appForeground italic ml-2 mb-4" onPress={() => {
            setModeOptionsHidden(false);
          }}>Show More Options</Text>
        }
        <Text className="text-appPrimary mx-2 font-semibold text-lg">Things to Remember</Text>
        <View className="flex-row mx-2">
          <Text className="text-appPrimary mr-2">•</Text>
          <Text className="text-appPrimary flex-shrink">If you decline an event, you will no longer receive updates if its time or location changes.</Text>
        </View>
        <View className="flex-row mx-2 mb-4">
          <Text className="text-appPrimary mr-2">•</Text>
          <Text className="text-appPrimary flex-shrink">If an event location or time is updated, you will be requested to RSVP again.</Text>
        </View>
        <View className="mb-8" />
      </ScrollView>
    </FixedSafeAreaView>
  )
}

export default CreatePostFromIg;