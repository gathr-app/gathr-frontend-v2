import HomeView from "@/components/homeView";
import { goToBasePost } from "@/utils/api/feed";
import { ProfileCache } from "@/utils/cache";
import { withNavigationAnimation } from "@/utils/helpers";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import * as WebBrowser from "expo-web-browser";
import { useGlobalContext } from "@/app/_layout";
import { useIsFocused } from "@react-navigation/native";
import { GlobalData } from "@/utils/globalData";

const Home = () => {
  
  const { user } = useGlobalContext();

  useEffect(() => { // deep link handling
    if (GlobalData.deepLinkData === null) return;
    const deepLinkData = {...GlobalData.deepLinkData};
    GlobalData.deepLinkData = null;
    if (deepLinkData.postId && deepLinkData.occurrenceId) {
      router.push(`/checkin?postId=${deepLinkData.postId}&occurrenceId=${deepLinkData.occurrenceId}`);
    } else if (deepLinkData.post) {
      goToBasePost(deepLinkData.post as string, user.email);
    } else if (deepLinkData.userId) {
      ProfileCache.getProfileById(deepLinkData.userId as string).then((cacheItem) => {
        GlobalData.orgProps = {
          filterType: "_org",
          filterKey: deepLinkData.userId as string,
          shortName: cacheItem.shortName,
          description: cacheItem.bio,
          pfpUrl: cacheItem.profilePicUrl,
          memberCount: cacheItem.memberCount,
        }
        router.push("/home/orgPage");
      });
    }
  }, []);
  return <HomeView />
};
export default Home;