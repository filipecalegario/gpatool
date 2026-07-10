export default {
  "templateName": "style1_02-carrossel-4-4x5",
  "outputName": "style1_02-carrossel-4-4x5.png",
  "canvas": { "width": 1080, "height": 1350 },
  "coordinateSystem": "center",
  "templateImage": "style1_02-carrossel-4-4x5.png",
  "zones": [
    {
      "id": "main_title", "type": "text", "source": "blog_mural.main_title",
      "x": 540, "y": 188, "width": 880, "height": 175,
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "700", "fontSize": 55, "color": "#403324", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.1 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 34, "allowWrap": true, "ellipsis": true }
    },
    {
      "id": "presentation_image", "type": "image", "source": "shared_blog_top_image",
      "x": 540, "y": 540, "width": 1080, "height": 1080, "fit": "cover", "clip": true
    },
    {
      "id": "references_summary", "type": "text", "source": "blog_mural.references_summary",
      "x": 540, "y": 1200, "width": 874, "height": 103,
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "400", "fontSize": 36, "color": "#717175", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.1 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 22, "allowWrap": true, "ellipsis": true }
    }
  ]
} as const;
