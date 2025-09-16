import { useGlobalContext } from "@/app/_layout"
import { Image } from "expo-image";
import { TouchableOpacity, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { askAndRedirectIfDeclined, handleError } from "@/utils/helpers";
import { useState } from "react";
import { getStorage } from "@react-native-firebase/storage";
import { appConstants } from "@/utils/constants";
import { ProfileCache } from "@/utils/cache";
import { MaterialIcons } from "@expo/vector-icons";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const OrgPfpUploader: React.FC<{ onStart: () => void, onEnd: () => void }> = ({ onStart, onEnd }) => {

  const { user, setUser } = useGlobalContext();
  const [loading, setLoading] = useState(false);

  return (
    <TouchableOpacity disabled={loading} className={`relative ${loading ? "opacity-50" : ""}`} onPress={() => {
      const runAsync = async () => {
        if (user.orgId === null) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const permissions = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissions.granted) {
          await askAndRedirectIfDeclined("Gathr needs access to your Media Library in order to add photos. Please grant access in Settings.")
          return;
        }
        const pickerResult = await ImagePicker.launchImageLibraryAsync({
          allowsMultipleSelection: false,
          quality: 0,
          mediaTypes: ["images"],
        });
        const assets = pickerResult.assets;
        if (assets === null || assets.length === 0) { return; }
        setLoading(true);
        onStart();
        const blob = await fetch(assets[0].uri).then((res) => res.blob());
        if (blob.size > appConstants.IMAGE_UPLOAD_MAX_MB * 1024 * 1024) {
          throw new Error(`This file is over the limit of ${appConstants.IMAGE_UPLOAD_MAX_MB} MB!`);
        }
        const res = await getStorage().ref(`profilePics/${user.orgId}`).put(blob);
        if (res.state === "success") {
          const profileCache = await ProfileCache.getProfileById(user.orgId);
          if (profileCache === null) return;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          const pfpUrl = ProfileCache.makePfpUrl(user.orgId, true);
          ProfileCache.updateItem(user.orgId, {
            ...profileCache,
            profilePicUrl: pfpUrl,
          });
          setUser((curr) => ({
            ...curr,
            orgPictureUrl: pfpUrl,
          }));
        } else {
          throw new Error(res.error?.message ?? "Failed to upload image. Please try again.");
        }
      };
      runAsync().catch((e) => {
        handleError(e);
      }).finally(() => {
        setLoading(false);
        onEnd();
      });
    }}>
      <Image source={{ uri: user.orgPictureUrl ?? undefined }} className="w-24 h-24 rounded-full" />
      <View className="absolute top-0 right-2 rounded-full p-1 bg-appBackground border border-appPrimary">
        <MaterialIcons
          name="edit"
          color={colors.appPrimary}
          size={15}
        />
      </View>
    </TouchableOpacity>
  );
};

export default OrgPfpUploader;