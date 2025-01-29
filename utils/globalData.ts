import { IgGathrPostData } from "./interfaces";

export class GlobalData {
  static writePostFlag: "create" | "update" | "delete" | null = null;
  static postData: IgGathrPostData | null = null;
  static isReview = false;
};