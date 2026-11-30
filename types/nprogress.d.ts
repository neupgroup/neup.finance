declare module 'nprogress' {
  type NProgressController = {
    set(value: number): NProgressController;
    start(): NProgressController;
    done(force?: boolean): NProgressController;
  };

  const NProgress: NProgressController;
  export default NProgress;
}
