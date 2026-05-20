export default {
  "templateName": "style2_03-stories-9x16",
  "outputName": "style2_03-stories-9x16.png",
  "canvas": { "width": 1080, "height": 1920 },
  "coordinateSystem": "center",
  "templateImage": "style2_03-stories-9x16.png",
  "zones": [
    {
      "id": "story_image", "type": "image", "source": "ai_generated_image",
      "x": 540, "y": 1050, "width": 1080, "height": 1080, "fit": "cover", "clip": true
    },
    {
      "id": "main_title", "type": "text", "source": "blog_mural.main_title",
      "x": 540, "y": 995, "width": 880, "height": 175,
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "400", "fontSize": 42, "color": "#FFFFFF", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.1 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 28, "allowWrap": true, "ellipsis": true }
    },
    {
      "id": "subtitle", "type": "text", "source": "blog_mural.subtitle",
      "x": 540, "y": 1170, "width": 880, "height": 80,
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "400", "fontSize": 36, "color": "#FFFFFF", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.0 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 24, "allowWrap": true, "ellipsis": true }
    }
  ]
} as const;
