export default {
  "templateName": "style1_02-carrossel-2-4x5",
  "outputName": "style1_02-carrossel-2-4x5.png",
  "canvas": { "width": 1080, "height": 1350 },
  "coordinateSystem": "center",
  "templateImage": "style1_02-carrossel-2-4x5.png",
  "zones": [
    {
      "id": "support_text_slide2", "type": "text", "source": "blog_mural.slide2",
      "x": 540, "y": 290, "width": 874, "height": 385,
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "400", "fontSize": 42, "color": "#000000", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.15 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 28, "allowWrap": true, "ellipsis": true }
    },
    {
      "id": "support_image_slide2", "type": "image", "source": "ai_generated_image",
      "x": 540, "y": 985, "width": 1080, "height": 730, "fit": "cover", "clip": true
    }
  ]
} as const;
