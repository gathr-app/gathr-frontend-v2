import { Tabs } from "expo-router";

import { TabIcon } from "@/components/tabs";
import { useGlobalContext } from "../_layout";
import React from "react";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
const tabs = [
  ["home", "home", "home"],
  ["search", "search", "search"],
  ["create", "add", "create"],
  ["calendar", "calendar-month", "calendar"],
  ["settings", "settings", "settings"]
];

const TabLayout = () => {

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
          tabBarIconStyle: {
            width: "100%"
          },
          tabBarHideOnKeyboard: true
        }}
      >
        {tabs.map(([tab, iconName, tabName], idx) => {
          const capitalizedTab = tabName.charAt(0).toUpperCase() + tabName.slice(1);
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
                    iconName={iconName}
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