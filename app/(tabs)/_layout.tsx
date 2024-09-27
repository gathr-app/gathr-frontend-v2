import { StatusBar } from "expo-status-bar";
import { Redirect, Tabs } from "expo-router";
import { Image, Text, View } from "react-native";

import "expo-router/entry"
const tailwindConfig = require("@/tailwind.config")

import { Icons } from "@/utils/constants";

interface TabIconProps {
  iconStr: string;
  color: string;
  name: string;
  focused: boolean;
}

const TabIcon: React.FC<TabIconProps> = ({ iconStr, color, name, focused }) => {
  const Icon = Icons[iconStr];
  return (
    <View className="flex items-center justify-center gap-2">
      {Icon !== undefined &&
        <Icon color={color} />
      }
      <Text
        className="text-xs"
        style={{ color: color }}
      >
        {name}
      </Text>
    </View>
  );
};

const tabs = ["home", "create", "settings"];

const TabLayout = () => {

  const { colors } = tailwindConfig.theme.extend;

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
            height: 90,
          },
        }}
      >
        {tabs.map((tab, idx) => {
          const capitalizedTab = tab.charAt(0).toUpperCase() + tab.slice(1);
          return (
            <Tabs.Screen
              key={idx}
              name={tab}
              options={{
                title: capitalizedTab,
                headerShown: false,
                tabBarIcon: ({ color, focused }) => (
                  <TabIcon
                    iconStr={tab}
                    color={color}
                    name={capitalizedTab}
                    focused={focused}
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