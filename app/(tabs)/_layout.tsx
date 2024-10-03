import { StatusBar } from "expo-status-bar";
import { Redirect, Tabs } from "expo-router";
import { Image, Text, View } from "react-native";

import { TabIcon } from "@/components/tabs";
import { useGlobalContext } from "../_layout";

const tailwindConfig = require("@/tailwind.config");
const tabs = ["home", "create", "settings"];

const TabLayout = () => {

  const { colors } = tailwindConfig.theme.extend;
  const { isCreateOptionHidden } = useGlobalContext();

  return (
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.appPrimary,
          tabBarInactiveTintColor: colors.appSecondary,
          tabBarShowLabel: false,
          tabBarStyle: {
            paddingTop: 6,
            backgroundColor: colors.appBackground2,
            borderTopWidth: 0,
            height: 85,
          },
        }}
      >
        {tabs.map((tab, idx) => {
          const capitalizedTab = tab.charAt(0).toUpperCase() + tab.slice(1);
          return (
            <Tabs.Screen
              redirect={tab === "create" && isCreateOptionHidden}
              key={idx}
              name={tab}
              options={{
                headerShown: false,
                title: capitalizedTab,
                tabBarIcon: ({ color }) => (
                  <TabIcon
                    iconStr={tab}
                    color={color}
                    name={capitalizedTab}
                  />
                ),
              }}
            />
          )
        })}
      </Tabs>
    </>
  );
};

export default TabLayout;