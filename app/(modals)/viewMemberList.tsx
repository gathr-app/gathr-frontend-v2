import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Platform, ScrollView, Text, TouchableOpacity, View } from "react-native";
import ContextMenu from "react-native-context-menu-view";
import { MaterialIcons } from "@expo/vector-icons";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { Spinner } from "@/components/progress";
import { MemberListCache } from "@/utils/cache";
import { showAlert } from "@/utils/helpers";
import colors from "@/colors";

const ViewMemberList = () => {

  const [memberList, setMemberList] = useState<string[] | null>(null);

  useEffect(() => {
    MemberListCache.getMemberList().then((memberList_) => { setMemberList(memberList_); });
  }, []);
  const router = useRouter();

  return (
    <FixedSafeAreaView disableTopSafeArea className="bg-appBackground flex-1">
      {Platform.OS === "android" &&
        <FixedSafeAreaView disableBottomSafeArea className="bg-appBackground2" />
      }
      <View className="flex-row py-2 px-2 items-center bg-appBackground2 mb-4">
        <TouchableOpacity onPress={() => { router.dismiss(); }}>
          <MaterialIcons
            className="mr-2"
            color={colors.appPrimary}
            name="arrow-back-ios-new"
            size={25}
          />
        </TouchableOpacity>
        {memberList !== null &&
          <Text className="text-appPrimary">{`${memberList.length} member${memberList.length === 1 ? "" : "s"}`}</Text>
        }
        <ContextMenu dropdownMenuMode className="ml-auto" disabled={memberList === null} actions={[
          { title: "Copy list" },
          { title: "Send message" },
        ]} onPress={(e) => {
          if (memberList === null) return;
          const stringMembers = memberList.join();
          if (e.nativeEvent.index === 0) {
            Clipboard.setStringAsync(stringMembers);
            showAlert("Data copied!");
          } else if (e.nativeEvent.index === 1) {
            Linking.openURL(`mailto:${stringMembers}`);
          }
        }}>
          <TouchableOpacity className="bg-appForeground px-4 py-2 rounded-md">
            <Text className="text-appPrimary">Actions</Text>
          </TouchableOpacity>
        </ContextMenu>
      </View>
      {memberList === null ?
        <Spinner /> :
        <ScrollView showsVerticalScrollIndicator={false}>
          <View className="flex-row flex-wrap mx-1">
            {memberList.map((member, idx) =>
              <TouchableOpacity key={idx} className="px-2 py-1 bg-appForeground rounded-full m-1" onPress={() => {
                Linking.openURL(`mailto:${member}`);
              }}>
                <Text className="text-appPrimary">{member}</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      }
    </FixedSafeAreaView>
  );
}

export default ViewMemberList;