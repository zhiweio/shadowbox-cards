export function createCardContext(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    failIfMajorPerformanceCaveat: true,
    powerPreference: 'high-performance',
  });
  if (!context) return null;

  // SwiftShader can accept failIfMajorPerformanceCaveat while blocking the main
  // thread for seconds on the first environment map. Use the canvas preview.
  let renderer = context.getParameter(context.RENDERER);
  if (renderer === 'WebKit WebGL') {
    const info = context.getExtension('WEBGL_debug_renderer_info');
    if (info) renderer = context.getParameter(info.UNMASKED_RENDERER_WEBGL);
  }
  return /swiftshader|llvmpipe|software rasterizer/i.test(renderer) ? null : context;
}
