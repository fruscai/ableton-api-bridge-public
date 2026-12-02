{
  "patcher": {
    "fileversion": 1,
    "appversion": {
      "major": 9,
      "minor": 1,
      "revision": 4,
      "architecture": "x64",
      "modernui": 1
    },
    "rect": [
      0,
      0,
      360,
      260
    ],
    "boxes": [
      {
        "box": {
          "id": "obj-0",
          "maxclass": "message",
          "text": "enable",
          "patching_rect": [
            30,
            20,
            70,
            22
          ]
        }
      },
      {
        "box": {
          "id": "obj-1",
          "maxclass": "newobj",
          "text": "node.script gate.js @autostart 1",
          "patching_rect": [
            30,
            64,
            225,
            22
          ]
        }
      },
      {
        "box": {
          "id": "obj-2",
          "maxclass": "newobj",
          "text": "deferlow",
          "patching_rect": [
            30,
            110,
            70,
            22
          ]
        }
      },
      {
        "box": {
          "id": "obj-3",
          "maxclass": "newobj",
          "text": "js probe.js",
          "patching_rect": [
            30,
            155,
            100,
            22
          ]
        }
      },
      {
        "box": {
          "id": "obj-4",
          "maxclass": "newobj",
          "text": "print BridgeProbe",
          "patching_rect": [
            30,
            200,
            135,
            22
          ]
        }
      }
    ],
    "lines": [
      {
        "patchline": {
          "source": [
            "obj-0",
            0
          ],
          "destination": [
            "obj-1",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "obj-1",
            0
          ],
          "destination": [
            "obj-2",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "obj-2",
            0
          ],
          "destination": [
            "obj-3",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "obj-3",
            0
          ],
          "destination": [
            "obj-4",
            0
          ]
        }
      }
    ]
  }
}