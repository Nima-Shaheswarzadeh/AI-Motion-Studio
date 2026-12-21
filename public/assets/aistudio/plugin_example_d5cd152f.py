def run(project):
    """Example offline project transform for A/B tests."""
    import copy

    result = copy.deepcopy(project)
    result.setdefault("style", {}).setdefault("colors", {})["accent"] = "#FFC978"
    for scene in result["scenes"]:
        scene["transition"] = "sweep"
    return result
