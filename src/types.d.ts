// esbuild가 .css를 문자열로 불러온다(build.mjs의 loader 설정).
declare module "*.css" {
  const text: string;
  export default text;
}
