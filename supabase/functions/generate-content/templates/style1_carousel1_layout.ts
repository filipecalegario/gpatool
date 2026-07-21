export default {
  "templateName": "style1_02-carrossel-1-4x5",
  "outputName": "style1_02-carrossel-1-4x5.png",
  "canvas": { "width": 1080, "height": 1350 },
  "coordinateSystem": "center",
  "templateImage": "style1_02-carrossel-1-4x5.png",
  "zones": [
    {
      "id": "main_image", "type": "image", "source": "ai_generated_image",
      "x": 540, "y": 540, "width": 1080, "height": 1080, "fit": "cover", "clip": true
    },
    {
      "id": "blog_title", "type": "text", "source": "blog_mural.title",
      "x": 540, "y": 815, "width": 880, "height": 175, "maxChars": 80,
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "700", "fontSize": 55, "color": "#403324", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.05 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 36, "allowWrap": true, "ellipsis": false }
    },
    {
      "id": "blog_subtitle", "type": "text", "source": "blog_mural.subtitle",
      "x": 540, "y": 990, "width": 880, "height": 80,
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "400", "fontSize": 42, "color": "#403324", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.0 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 28, "allowWrap": true, "ellipsis": true }
    },
    {
      "id": "footer_project_date", "type": "text", "source": "project_name_and_date",
      "format": "{{project_name}}, {{date}}",
      "x": 540, "y": 1220, "width": 880, "height": 60,
      "constraints": { "projectNameMaxChars": 35 },
      "textStyle": { "fontFamily": "Montserrat", "fontWeight": "400", "fontSize": 24, "color": "#403324", "textAlign": "left", "verticalAlign": "middle", "lineHeight": 1.0 },
      "fitBehavior": { "mode": "shrink_to_fit", "minFontSize": 20, "allowWrap": false, "ellipsis": true }
    }
  ]
} as const;
