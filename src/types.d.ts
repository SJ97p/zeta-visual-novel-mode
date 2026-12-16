// esbuild가 .css를 문자열로 불러온다(build.mjs의 loader 설정).
/** .css 파일을 문자열로 불러오는 빌드 선언. 구현: SJ97p */
declare module "*.css" {
  const text: string;
  export default text;
}
