export default {
  "templateName": "style2_01-blog-topo-16x9",
  "outputName": "style2_01-blog-topo-16x9.png",
  "canvas": {
    "width": 1920,
    "height": 1080
  },
  "coordinateSystem": "center",
  "templateImage": "style2_01-blog-topo-16x9.png",
  "zones": [
    {
      "id": "main_image",
      "type": "image",
      "source": "ai_generated_image",
      "description": "Imagem ilustrativa principal relacionada ao conteúdo do blog",
      "x": 540,
      "y": 540,
      "width": 1080,
      "height": 1080,
      "fit": "cover",
      "clip": true
    },
    {
      "id": "blog_title",
      "type": "text",
      "source": "blog_mural.title",
      "description": "Título principal do post do blog",
      "x": 1500,
      "y": 295,
      "width": 640,
      "height": 390,
      "maxChars": 75,
      "textStyle": {
        "fontFamily": "Montserrat",
        "fontWeight": "700",
        "fontSize": 60,
        "color": "#FFFFFF",
        "textAlign": "left",
        "verticalAlign": "top",
        "lineHeight": 1.05
      },
      "fitBehavior": {
        "mode": "shrink_to_fit",
        "minFontSize": 42,
        "allowWrap": true,
        "ellipsis": false
      }
    },
    {
      "id": "footer_project_date",
      "type": "text",
      "source": "project_name_and_date",
      "description": "Rodapé com nome do projeto e data, separados por vírgula",
      "format": "{{project_name}}, {{date}}",
      "x": 1500,
      "y": 950,
      "width": 640,
      "height": 60,
      "constraints": {
        "projectNameMaxChars": 35
      },
      "textStyle": {
        "fontFamily": "Montserrat",
        "fontWeight": "400",
        "fontSize": 24,
        "color": "#FFFFFF",
        "textAlign": "left",
        "verticalAlign": "middle",
        "lineHeight": 1.0
      },
      "fitBehavior": {
        "mode": "shrink_to_fit",
        "minFontSize": 20,
        "allowWrap": false,
        "ellipsis": true
      }
    }
  ]
} as const;
