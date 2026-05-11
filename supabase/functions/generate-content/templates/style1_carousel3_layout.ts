export default {
  "templateName": "style1_02-carrossel-3-4x5",
  "outputName": "style1_02-carrossel-3-4x5.png",
  "canvas": { "width": 1080, "height": 1350 },
  "coordinateSystem": "center",
  "templateImage": "style1_02-carrossel-3-4x5.png",
  "zones": [
    {
      "id": "slide3_paragraph1", "type": "text", "source": "blog_mural.slide3_paragraph1",
      "x": 540, "y": 290, "width": 874, "height": 386,
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "400", "fontSize": 42, "color": "#000000", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.15 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 28, "allowWrap": true, "ellipsis": true }
    },
    {
      "id": "support_image_slide3", "type": "image", "source": "ai_generated_image",
      "x": 540, "y": 750, "width": 1080, "height": 433, "fit": "cover", "clip": true
    },
    {
      "id": "slide3_paragraph2", "type": "text", "source": "blog_mural.slide3_paragraph2",
      "x": 540, "y": 1117, "width": 874, "height": 201,
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "400", "fontSize": 36, "color": "#000000", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.15 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 24, "allowWrap": true, "ellipsis": true }
    }
  ]
} as const;
