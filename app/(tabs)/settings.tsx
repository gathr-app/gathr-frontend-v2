import { View, Text, Button } from "react-native";
import React from "react";

const test = async () => {
  const url = "https://graph.instagram.com/v20.0/17988690986566756?fields=id,caption,media_product_type,media_type,media_url,permalink,thumbnail_url&access_token=IGQWROX0l6SjVIbnpCc0t5RUlsNU9sdWZAvVVNHVVlBNDVzM0gwbTdCcFRfYTZAWVTczeWJOMjI3ZA25mejVOTjdQU181ZATZAZAck9sYV82dnFNaDAyMllHajFrZAjJ5bDFMcENKY3IzcU5HdlZA4UQZDZD";
  // const url = "https://graph.instagram.com/v20.0/17841467678508125/media?limit=1&access_token=IGQWROX0l6SjVIbnpCc0t5RUlsNU9sdWZAvVVNHVVlBNDVzM0gwbTdCcFRfYTZAWVTczeWJOMjI3ZA25mejVOTjdQU181ZATZAZAck9sYV82dnFNaDAyMllHajFrZAjJ5bDFMcENKY3IzcU5HdlZA4UQZDZD";
  const resp = await fetch(url, { method: "GET" });
  const res = await resp.json();
  console.log(res);
}

const Settings = () => {
  return (
    <View className="flex-1 items-center justify-center bg-appBackground">
      <Button title="test" onPress={() => {
        test();
      }} />
    </View>
  )
}

export default Settings